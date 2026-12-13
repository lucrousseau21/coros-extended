import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const CHUNK_SIZE = 2800;
let cachedSecretBuffer: Buffer | null = null;

export function getSessionSecretKey(): Buffer {
  if (cachedSecretBuffer) return cachedSecretBuffer;

  const envSecret = process.env.COROS_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    cachedSecretBuffer = crypto
      .createHash("sha256")
      .update(envSecret)
      .digest();
    return cachedSecretBuffer;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "COROS_SESSION_SECRET must be set (at least 16 characters) in production.",
    );
  }

  const secretPath = path.join(process.cwd(), ".coros-session-secret");
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf8").trim();
      if (existing.length >= 32) {
        cachedSecretBuffer = crypto
          .createHash("sha256")
          .update(existing)
          .digest();
        return cachedSecretBuffer;
      }
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    cachedSecretBuffer = crypto
      .createHash("sha256")
      .update(generated)
      .digest();
    return cachedSecretBuffer;
  } catch {
    const fallback = crypto.randomBytes(32);
    cachedSecretBuffer = fallback;
    return cachedSecretBuffer;
  }
}

export function encryptPayload(value: unknown): string {
  const key = getSessionSecretKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64url");
}

export function decryptPayload<T>(token: string): T | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const key = getSessionSecretKey();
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

export function splitIntoChunks(
  value: string,
  chunkSize = CHUNK_SIZE,
): string[] {
  if (!value) return [];
  const chunks: string[] = [];
  for (let i = 0; i < value.length; i += chunkSize) {
    chunks.push(value.slice(i, i + chunkSize));
  }
  return chunks;
}
