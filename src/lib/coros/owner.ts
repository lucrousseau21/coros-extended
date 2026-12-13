import "server-only";
import { resolveArchiveKeyMaterial } from "@/lib/db/archive-crypto";
import {
  buildProfileFingerprint,
  extractJwtUserId,
  isOwnerUserId,
} from "./archive-merge";
import { CorosMcpClient } from "./mcp-client";
import { parseUserInfo } from "./parsers";
import type { CorosTokenSession } from "./types";

export interface OwnerContext {
  userId?: string;
  updatedSession: CorosTokenSession;
  sessionMutated: boolean;
  isOwner: boolean;
  ownerConfigured: boolean;
  archiveReady: boolean;
  missingArchiveConfig: string[];
}

export function isOwnerConfigured(): boolean {
  return Boolean(process.env.COROS_OWNER_ID?.trim());
}

export function getMissingArchiveConfig(): string[] {
  const missing: string[] = [];
  const dbUrl =
    process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
  if (!dbUrl) {
    missing.push("DATABASE_URL");
  }
  if (!resolveArchiveKeyMaterial()) {
    missing.push("COROS_DATA_ENCRYPTION_KEY");
  }
  return missing;
}

export function isNeonArchiveReady(): boolean {
  return getMissingArchiveConfig().length === 0;
}

export async function resolveSessionUserId(
  session: CorosTokenSession,
  client?: CorosMcpClient,
): Promise<{
  userId?: string;
  updatedSession: CorosTokenSession;
  mutated: boolean;
}> {
  if (session.userId?.trim()) {
    return {
      userId: session.userId.trim(),
      updatedSession: session,
      mutated: false,
    };
  }

  const fromJwt = extractJwtUserId(session.accessToken);
  if (fromJwt) {
    return {
      userId: fromJwt,
      updatedSession: { ...session, userId: fromJwt },
      mutated: true,
    };
  }

  try {
    const mcp = client ?? new CorosMcpClient(session);
    const res = await mcp.callTool("queryUserInfo", {});
    if (!res.isError) {
      const profile = parseUserInfo(res.rawText, res.structuredContent);
      const fingerprint = buildProfileFingerprint(
        session.region,
        session.issuer,
        profile,
        res.rawText,
      );
      if (fingerprint) {
        const latestSession = client ? mcp.getSession() : session;
        return {
          userId: fingerprint,
          updatedSession: { ...latestSession, userId: fingerprint },
          mutated: true,
        };
      }
    }
  } catch {
    // Do not fail request if queryUserInfo is unavailable
  }

  return {
    userId: undefined,
    updatedSession: session,
    mutated: false,
  };
}

export async function resolveOwnerContext(
  session: CorosTokenSession,
  client?: CorosMcpClient,
): Promise<OwnerContext> {
  const ownerConfigured = isOwnerConfigured();
  const missingArchiveConfig = getMissingArchiveConfig();
  const archiveReady = missingArchiveConfig.length === 0;

  const { userId, updatedSession, mutated } = await resolveSessionUserId(
    session,
    client,
  );
  const isOwner =
    ownerConfigured && isOwnerUserId(userId, process.env.COROS_OWNER_ID);

  return {
    userId,
    updatedSession,
    sessionMutated: mutated,
    isOwner,
    ownerConfigured,
    archiveReady,
    missingArchiveConfig,
  };
}
