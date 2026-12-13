import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { extractJwtUserId } from "./archive-merge";
import {
  decryptPayload,
  encryptPayload,
  splitIntoChunks,
} from "./session-crypto";
import type {
  CorosRegion,
  CorosTokenSession,
  PendingCorosAuth,
} from "./types";

const SESSION_COOKIE_PREFIX = "coros_s_";
const SESSION_COUNT_COOKIE = "coros_s_count";
const PENDING_COOKIE = "coros_pending_auth";
const MAX_CHUNKS = 12;
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;
const PENDING_MAX_AGE_SECONDS = 60 * 10;

export { decryptPayload, encryptPayload, splitIntoChunks };

export async function readCorosSession(): Promise<CorosTokenSession | null> {
  const cookieStore = await cookies();
  const countRaw = cookieStore.get(SESSION_COUNT_COOKIE)?.value;
  const count = countRaw ? Number.parseInt(countRaw, 10) : 0;
  if (!Number.isFinite(count) || count <= 0 || count > MAX_CHUNKS) {
    return null;
  }
  let joined = "";
  for (let i = 0; i < count; i += 1) {
    const part = cookieStore.get(`${SESSION_COOKIE_PREFIX}${i}`)?.value;
    if (!part) return null;
    joined += part;
  }
  const parsed = decryptPayload<CorosTokenSession>(joined);
  if (!parsed || !parsed.accessToken || !parsed.refreshToken) {
    return null;
  }
  return parsed;
}

function cookieBaseOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function writeCorosSessionCookies(
  res: NextResponse,
  session: CorosTokenSession,
): void {
  const encrypted = encryptPayload(session);
  const chunks = splitIntoChunks(encrypted);
  res.cookies.set(
    SESSION_COUNT_COOKIE,
    String(chunks.length),
    cookieBaseOptions(SESSION_MAX_AGE_SECONDS),
  );
  for (let i = 0; i < MAX_CHUNKS; i += 1) {
    const name = `${SESSION_COOKIE_PREFIX}${i}`;
    if (i < chunks.length) {
      res.cookies.set(
        name,
        chunks[i],
        cookieBaseOptions(SESSION_MAX_AGE_SECONDS),
      );
    } else {
      res.cookies.set(name, "", cookieBaseOptions(0));
    }
  }
}

export function clearCorosSessionCookies(res: NextResponse): void {
  res.cookies.set(SESSION_COUNT_COOKIE, "", cookieBaseOptions(0));
  for (let i = 0; i < MAX_CHUNKS; i += 1) {
    res.cookies.set(`${SESSION_COOKIE_PREFIX}${i}`, "", cookieBaseOptions(0));
  }
  res.cookies.set(PENDING_COOKIE, "", cookieBaseOptions(0));
}

export function writePendingAuthCookie(
  res: NextResponse,
  pending: PendingCorosAuth,
): void {
  const encrypted = encryptPayload(pending);
  res.cookies.set(
    PENDING_COOKIE,
    encrypted,
    cookieBaseOptions(PENDING_MAX_AGE_SECONDS),
  );
}

export async function readPendingAuthCookie(): Promise<PendingCorosAuth | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PENDING_COOKIE)?.value;
  if (!raw) return null;
  return decryptPayload<PendingCorosAuth>(raw);
}

export function clearPendingAuthCookie(res: NextResponse): void {
  res.cookies.set(PENDING_COOKIE, "", cookieBaseOptions(0));
}

export interface LocalCliTokenMatch {
  region: CorosRegion;
  path: string;
  session: CorosTokenSession;
}

export function detectLocalCorosCliToken(
  preferredRegion?: CorosRegion,
): LocalCliTokenMatch | null {
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  const root = path.join(os.homedir(), ".coros-mcp-skill-gateway");
  const candidates: Array<{ region: CorosRegion; dir: string; issuer: string }> = [
    { region: "eu", dir: "eu", issuer: "https://mcpeu.coros.com" },
    { region: "us", dir: "us", issuer: "https://mcpus.coros.com" },
    { region: "cn", dir: "cn", issuer: "https://mcpcn.coros.com" },
  ];
  const ordered = preferredRegion
    ? [
        ...candidates.filter((c) => c.region === preferredRegion),
        ...candidates.filter((c) => c.region !== preferredRegion),
      ]
    : candidates;

  for (const item of ordered) {
    const tokenFile = path.join(root, item.dir, "token.json");
    try {
      if (!fs.existsSync(tokenFile)) continue;
      const raw = JSON.parse(fs.readFileSync(tokenFile, "utf8")) as {
        access_token?: string;
        refresh_token?: string;
        expires_at_epoch?: number;
        token_type?: string;
        scope?: string;
        client_id?: string;
      };
      if (!raw.access_token || !raw.refresh_token) continue;
      return {
        region: item.region,
        path: tokenFile,
        session: {
          accessToken: raw.access_token,
          refreshToken: raw.refresh_token,
          expiresAtEpoch: Number(raw.expires_at_epoch || 0),
          tokenType: raw.token_type || "Bearer",
          scope: raw.scope || "openid offline_access mcp.tools",
          clientId: raw.client_id,
          userId: extractJwtUserId(raw.access_token),
          issuer: item.issuer,
          mcpUrl: `${item.issuer}/mcp`,
          region: item.region,
        },
      };
    } catch {
      continue;
    }
  }
  return null;
}
