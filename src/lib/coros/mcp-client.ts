import "server-only";
import crypto from "node:crypto";
import { refreshCorosToken } from "./oauth";
import type { CorosTokenSession, McpToolInfo } from "./types";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const READ_CACHE = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function tokenFingerprint(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex").slice(0, 12);
}

function readCached<T>(key: string): T | null {
  const hit = READ_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    READ_CACHE.delete(key);
    return null;
  }
  return hit.value as T;
}

function writeCached<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): void {
  if (READ_CACHE.size > 400) {
    const firstKey = READ_CACHE.keys().next().value;
    if (firstKey) READ_CACHE.delete(firstKey);
  }
  READ_CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function clearMcpCacheForSession(session: CorosTokenSession): void {
  const prefix = `${tokenFingerprint(session.accessToken)}:`;
  for (const key of READ_CACHE.keys()) {
    if (key.startsWith(prefix)) {
      READ_CACHE.delete(key);
    }
  }
}

function parseMcpResponseBody(rawText: string, contentType: string): Record<string, unknown> {
  if (!rawText.trim()) return {};
  if (contentType.includes("text/event-stream")) {
    const events: string[] = [];
    let currentLines: string[] = [];
    for (const line of rawText.split(/\r?\n/)) {
      if (!line.trim()) {
        if (currentLines.length > 0) {
          events.push(currentLines.join("\n"));
          currentLines = [];
        }
        continue;
      }
      if (line.startsWith("data:")) {
        currentLines.push(line.slice(5).trimStart());
      }
    }
    if (currentLines.length > 0) {
      events.push(currentLines.join("\n"));
    }
    for (let i = events.length - 1; i >= 0; i -= 1) {
      try {
        return JSON.parse(events[i]) as Record<string, unknown>;
      } catch {
        continue;
      }
    }
    return {};
  }
  return JSON.parse(rawText) as Record<string, unknown>;
}

function unwrapMcpText(input: string): string {
  let current = input.trim();
  for (let i = 0; i < 2; i += 1) {
    if (current.startsWith('"') && current.endsWith('"')) {
      try {
        const parsed = JSON.parse(current);
        if (typeof parsed === "string") {
          current = parsed.trim();
          continue;
        }
      } catch {
        // Not valid JSON string literal
      }
    }
    break;
  }
  if (!current.includes("\n") && current.includes("\\n")) {
    current = current
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t");
  }
  return current;
}

export class CorosMcpError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "CorosMcpError";
    this.status = status;
  }
}

export class CorosMcpClient {
  private session: CorosTokenSession;
  private refreshed = false;
  private initialized = false;
  private requestCounter = 1;

  constructor(session: CorosTokenSession) {
    this.session = { ...session };
  }

  getSession(): CorosTokenSession {
    return this.session;
  }

  wasRefreshed(): boolean {
    return this.refreshed;
  }

  async ensureFreshToken(): Promise<CorosTokenSession> {
    const nowEpoch = Math.floor(Date.now() / 1000);
    if (this.session.expiresAtEpoch && nowEpoch + 60 >= this.session.expiresAtEpoch) {
      this.session = await refreshCorosToken(this.session);
      this.refreshed = true;
    }
    return this.session;
  }

  private async postJsonRpc(
    method: string,
    params: Record<string, unknown>,
    retried = false,
  ): Promise<Record<string, unknown>> {
    await this.ensureFreshToken();
    const id = this.requestCounter++;

    const res = await fetch(this.session.mcpUrl, {
      method: "POST",
      headers: {
        Authorization: `${this.session.tokenType || "Bearer"} ${this.session.accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    if (res.status === 401 && !retried) {
      this.session = await refreshCorosToken(this.session);
      this.refreshed = true;
      return this.postJsonRpc(method, params, true);
    }

    const rawText = await res.text();
    const contentType = res.headers.get("content-type") || "";
    let payload: Record<string, unknown>;
    try {
      payload = parseMcpResponseBody(rawText, contentType);
    } catch {
      throw new CorosMcpError(
        `Réponse MCP invalide pour ${method} (${res.status})`,
        res.status,
      );
    }

    if (!res.ok) {
      throw new CorosMcpError(
        `Erreur HTTP ${res.status} lors de l'appel ${method}`,
        res.status,
      );
    }

    if (payload.error && typeof payload.error === "object") {
      const errObj = payload.error as { message?: string; code?: number };
      throw new CorosMcpError(
        errObj.message || `Erreur MCP (${errObj.code ?? "unknown"})`,
      );
    }

    return payload;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    await this.postJsonRpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: {
        name: "COROS Extended",
        version: "1.0.0",
      },
    });
    this.initialized = true;
  }

  async listTools(options?: { forceRefresh?: boolean }): Promise<McpToolInfo[]> {
    const fp = tokenFingerprint(this.session.accessToken);
    const cacheKey = `${fp}:tools/list`;
    if (!options?.forceRefresh) {
      const cached = readCached<McpToolInfo[]>(cacheKey);
      if (cached) return cached;
    }

    await this.initialize();
    const tools: McpToolInfo[] = [];
    let cursor: string | undefined;

    for (let page = 0; page < 10; page += 1) {
      const params: Record<string, unknown> = cursor ? { cursor } : {};
      const response = await this.postJsonRpc("tools/list", params);
      const result = response.result as
        | { tools?: McpToolInfo[]; nextCursor?: string }
        | undefined;
      if (!result || !Array.isArray(result.tools)) {
        throw new CorosMcpError("Réponse tools/list incomplète.");
      }
      tools.push(...result.tools);
      if (!result.nextCursor) break;
      cursor = result.nextCursor;
    }

    writeCached(cacheKey, tools, 10 * 60 * 1000);
    return tools;
  }

  async callTool(
    name: string,
    args: Record<string, unknown> = {},
    options?: { forceRefresh?: boolean; cacheTtlMs?: number },
  ): Promise<{ rawText: string; structuredContent?: unknown; isError: boolean }> {
    const isReadOnly =
      name.startsWith("query") ||
      name.startsWith("get") ||
      name.startsWith("download");

    const fp = tokenFingerprint(this.session.accessToken);
    const cacheKey = `${fp}:${name}:${JSON.stringify(args)}`;

    if (isReadOnly && !options?.forceRefresh) {
      const cached = readCached<{
        rawText: string;
        structuredContent?: unknown;
        isError: boolean;
      }>(cacheKey);
      if (cached) return cached;
    }

    await this.initialize();
    const response = await this.postJsonRpc("tools/call", {
      name,
      arguments: args,
    });

    const result = response.result as
      | {
          isError?: boolean;
          structuredContent?: unknown;
          content?: Array<{ type?: string; text?: string; [k: string]: unknown }>;
        }
      | undefined;

    if (!result) {
      throw new CorosMcpError(`Résultat vide pour l'outil ${name}`);
    }

    const textParts: string[] = [];
    if (Array.isArray(result.content)) {
      for (const block of result.content) {
        if (typeof block?.text === "string" && block.text.trim()) {
          textParts.push(unwrapMcpText(block.text));
        } else if (block && typeof block === "object" && block.type !== "text") {
          textParts.push(JSON.stringify(block));
        }
      }
    }

    const rawText = unwrapMcpText(
      textParts.join("\n").trim() ||
        (result.structuredContent !== undefined
          ? JSON.stringify(result.structuredContent, null, 2)
          : ""),
    );

    const outcome = {
      rawText,
      structuredContent: result.structuredContent,
      isError: Boolean(result.isError),
    };

    if (isReadOnly && !outcome.isError) {
      writeCached(cacheKey, outcome, options?.cacheTtlMs ?? CACHE_TTL_MS);
    } else if (!isReadOnly && !outcome.isError) {
      clearMcpCacheForSession(this.session);
    }

    return outcome;
  }
}
