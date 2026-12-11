import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";

/** AES-256-GCM for OAuth tokens at rest. Format: v1.<iv>.<tag>.<ciphertext> (base64url). */
export class TokenVault {
  private key: Buffer;
  constructor(keyB64?: string) {
    // Dev/test fallback derives a key so the app boots; production requires TOKEN_KEY (see config.ts).
    this.key = keyB64 ? Buffer.from(keyB64, "base64") : createHash("sha256").update("twin-dev-only").digest();
    if (this.key.length !== 32) throw new Error("TOKEN_KEY must be 32 bytes, base64");
  }
  seal(plain: string): string {
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", this.key, iv);
    const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
    return ["v1", iv, c.getAuthTag(), ct].map((x) => (typeof x === "string" ? x : x.toString("base64url"))).join(".");
  }
  open(sealed: string): string {
    const [v, iv, tag, ct] = sealed.split(".");
    if (v !== "v1" || !iv || !tag || !ct) throw new Error("bad token format");
    const d = createDecipheriv("aes-256-gcm", this.key, Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
  }
}

export const randomToken = (n = 32) => randomBytes(n).toString("base64url");
export const sha256b64url = (s: string) => createHash("sha256").update(s).digest("base64url");
