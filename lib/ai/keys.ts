import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";

import type { ProviderId } from "@/lib/ai/catalogue";

const MIN_SECRET_LENGTH = 32;

/** Saved keys can only be read with the server's AI_KEYS_SECRET. */
export function hasKeysSecret() {
  return (process.env.AI_KEYS_SECRET ?? "").length >= MIN_SECRET_LENGTH;
}

function encryptionKey() {
  if (!hasKeysSecret()) {
    throw new Error("AI_KEYS_SECRET is missing or shorter than 32 characters");
  }
  return Buffer.from(
    hkdfSync("sha256", process.env.AI_KEYS_SECRET!, "", "ai-provider-keys", 32)
  );
}

/** The provider is part of the seal, so a key cannot be moved to another one. */
export function encryptKey(provider: ProviderId, key: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(provider));
  const data = Buffer.concat([cipher.update(key, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data]
    .map((part) => (typeof part === "string" ? part : part.toString("base64url")))
    .join(".");
}

/** Returns null when the key was saved with another secret or was changed. */
export function decryptKey(provider: ProviderId, encrypted: string) {
  const [version, iv, tag, data] = encrypted.split(".");
  if (version !== "v1" || !iv || !tag || !data || !hasKeysSecret()) return null;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(iv, "base64url"),
      { authTagLength: 16 }
    );
    decipher.setAAD(Buffer.from(provider));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(data, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}
