// Server only: AES-GCM sealing for the stored Google refresh token. Kept out of
// adsShared.ts because the admin page (a client component) imports that file.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

// ── keeping the Google sign-in ────────────────────────────────────────────────
// Sealed with a key derived from the OAuth client secret, which lives only in
// Vercel, so the database alone can't reach the ad account.
const keyFrom = (secret: string) => createHash("sha256").update(`tfusa-ads:${secret}`).digest();

export function seal(secret: string, value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function unseal<T>(secret: string, sealed: string): T | null {
  try {
    const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), iv);
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8")) as T;
  } catch {
    return null; // secret changed or value altered: treat as not connected
  }
}
