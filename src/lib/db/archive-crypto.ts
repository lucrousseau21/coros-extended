import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ARCHIVE_TOKEN_PREFIX = "v1:";

export function resolveArchiveKeyMaterial(
  env: NodeJS.ProcessEnv = process.env,
): Buffer | null {
  const explicitKey = env.COROS_DATA_ENCRYPTION_KEY?.trim();
  if (explicitKey && explicitKey.length >= 16) {
    return crypto.createHash("sha256").update(explicitKey, "utf8").digest();
  }

  const sessionSecret = env.COROS_SESSION_SECRET?.trim();
  if (sessionSecret && sessionSecret.length >= 16) {
    return crypto.createHash("sha256").update(sessionSecret, "utf8").digest();
  }

  // Never use an ephemeral random key in production — encrypted rows in Neon
  // would become unreadable after the next cold start.
  if (env.NODE_ENV === "production") {
    return null;
  }

  // In local dev without env vars, allow reusing the persisted dev session secret file if present.
  try {
    const secretPath = path.join(process.cwd(), ".coros-session-secret");
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf8").trim();
      if (existing.length >= 32) {
        return crypto.createHash("sha256").update(existing, "utf8").digest();
      }
    }
  } catch {
    // Ignore filesystem errors
  }

  return null;
}

export function encryptArchivePayload(value: unknown, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ARCHIVE_TOKEN_PREFIX}${Buffer.concat([iv, tag, ciphertext]).toString("base64url")}`;
}

export function decryptArchivePayload<T>(
  token: string,
  key: Buffer,
): T | null {
  try {
    if (!token.startsWith(ARCHIVE_TOKEN_PREFIX)) {
      return null;
    }
    const raw = Buffer.from(token.slice(ARCHIVE_TOKEN_PREFIX.length), "base64url");
    if (raw.length < 29) {
      return null;
    }
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return JSON.parse(plaintext.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function deriveOwnerHash(userId: string, key: Buffer): string {
  return crypto
    .createHmac("sha256", key)
    .update(`coros-owner:${userId}`, "utf8")
    .digest("hex");
}
