import { describe, it, expect } from "vitest";
import { createAuth } from "../src/index.js";

const fake = (body: unknown, status = 200, seen: { url: string; body?: string }[] = []) =>
  (async (url: string | URL, init?: RequestInit) => {
    seen.push({ url: String(url), body: init?.body as string });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;

const cfg = { supabaseUrl: "https://abc.supabase.co", supabaseAnonKey: "anon", apiUrl: "http://api" };
const session = { access_token: "at", refresh_token: "rt", expires_in: 3600, user: { id: "u1", email: "a@b.c" } };

describe("auth", () => {
  it("email code flow", async () => {
    const seen: { url: string; body?: string }[] = [];
    const a = createAuth(cfg, fake(session, 200, seen), () => 1000);
    expect(a.mode).toBe("supabase");
    await a.sendCode("a@b.c");
    const t = await a.verifyCode("a@b.c", " 123456 ");
    expect(t).toEqual({ accessToken: "at", refreshToken: "rt", expiresAt: 1000 + 3600_000, userId: "u1", email: "a@b.c" });
    expect(seen[0]!.url).toBe("https://abc.supabase.co/auth/v1/otp");
    expect(JSON.parse(seen[1]!.body!)).toEqual({ type: "email", email: "a@b.c", token: "123456" });
    expect(a.needsRefresh(t)).toBe(false);
  });
  it("surfaces Supabase errors", async () => {
    const a = createAuth(cfg, fake({ error_description: "Token has expired or is invalid" }, 403));
    await expect(a.verifyCode("a@b.c", "1")).rejects.toThrow(/expired/);
  });
  it("falls back to dev mode without Supabase", async () => {
    const a = createAuth({ apiUrl: "http://api" }, fake({ token: "dev", userId: "dev-x", expiresIn: 3600 }));
    expect(a.mode).toBe("dev");
    await expect(a.sendCode("a@b.c")).rejects.toThrow();
    expect((await a.devSignIn("x")).accessToken).toBe("dev");
  });
});
