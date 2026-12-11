import { describe, it, expect, beforeEach } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { devToken } from "../src/auth.js";
import { MemoryStore } from "../src/store/memory.js";
import { TokenVault } from "../src/crypto.js";

const config = loadConfig({
  NODE_ENV: "test", JWT_SECRET: "test-secret", PUBLIC_URL: "https://api.twin.test", WEB_URL: "https://twin.test",
  GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "gsec", ATLASSIAN_CLIENT_ID: "aid", ATLASSIAN_CLIENT_SECRET: "asec",
  GITHUB_CLIENT_ID: "hid", GITHUB_CLIENT_SECRET: "hsec",
});

type Call = { url: string; init?: RequestInit };
function fakeFetch(routes: Record<string, unknown>, calls: Call[]) {
  return (async (url: string | URL, init?: RequestInit) => {
    const u = String(url); calls.push({ url: u, init });
    const key = Object.keys(routes).find((k) => u.startsWith(k));
    if (!key) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(routes[key]), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

let store: MemoryStore, calls: Call[], auth: Record<string, string>;
beforeEach(async () => {
  store = new MemoryStore(); calls = [];
  auth = { authorization: `Bearer ${await devToken("test-secret", "user-1")}` };
});

const app = (routes: Record<string, unknown> = {}, planners?: any) =>
  buildApp({ config, store, fetch: fakeFetch(routes, calls), planners });

describe("ops", () => {
  it("health, ready, metrics", async () => {
    const a = await app();
    expect((await a.inject("/healthz")).json()).toEqual({ ok: true });
    expect((await a.inject("/readyz")).statusCode).toBe(200);
    expect((await a.inject("/metrics")).body).toMatch(/http_request_duration_seconds/);
  });
  it("rejects missing and bad tokens", async () => {
    const a = await app();
    expect((await a.inject({ method: "POST", url: "/v1/plan", payload: { task: "x" } })).statusCode).toBe(401);
    expect((await a.inject({ method: "POST", url: "/v1/plan", payload: { task: "x" }, headers: { authorization: "Bearer nope" } })).statusCode).toBe(401);
  });
});

describe("plan", () => {
  it("falls back to rules when the model fails", async () => {
    const a = await app({}, [{ name: "cloud-model", plan: async () => { throw new Error("down"); } }]);
    const r = await a.inject({ method: "POST", url: "/v1/plan", headers: auth, payload: { task: "revise physics" } });
    expect(r.json().source).toBe("rules");
  });
  it("plans a ticket", async () => {
    const a = await app();
    const r = await a.inject({ method: "POST", url: "/v1/plan", headers: auth, payload: { task: "PAY-482 Coupon bug", kind: "ticket" } });
    expect(r.json().steps[0]).toMatch(/pay-482/);
  });
  it("validates input", async () => {
    const a = await app();
    expect((await a.inject({ method: "POST", url: "/v1/plan", headers: auth, payload: { task: "" } })).statusCode).toBe(400);
  });
});

describe("sessions and data rights", () => {
  it("records, summarises, exports and erases", async () => {
    const a = await app();
    const r = await a.inject({ method: "POST", url: "/v1/sessions", headers: auth,
      payload: { startedAt: Date.now() - 1000, focusedMin: 25, stepsDone: 3, kind: "task" } });
    expect(r.statusCode).toBe(201);
    expect((await a.inject({ url: "/v1/progress", headers: auth })).json()).toMatchObject({ sessions: 1, focusedMin: 25, stepsDone: 3 });
    expect((await a.inject({ url: "/v1/me/export", headers: auth })).json().sessions).toHaveLength(1);
    expect((await a.inject({ method: "DELETE", url: "/v1/me", headers: auth })).statusCode).toBe(204);
    expect(store.sessions).toHaveLength(0);
  });
});

describe("oauth: google calendar", () => {
  it("runs the full PKCE flow, stores sealed tokens, and returns the next event", async () => {
    const soon = new Date(Date.now() + 40 * 60000).toISOString();
    const a = await app({
      "https://oauth2.googleapis.com/token": { access_token: "g-access", refresh_token: "g-refresh", expires_in: 3600 },
      "https://www.googleapis.com/calendar/v3/": { items: [{ summary: "Lab", start: { dateTime: soon } }] },
    });
    const list = (await a.inject({ url: "/v1/integrations", headers: auth })).json();
    expect(list.map((x: any) => x.id)).toEqual(["google", "atlassian", "github"]); // microsoft not configured
    const start = (await a.inject({ method: "POST", url: "/v1/integrations/google/start", headers: auth, payload: {} })).json();
    const u = new URL(start.url);
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("scope")).toContain("calendar.events.readonly");
    const cb = await a.inject(`/v1/integrations/google/callback?code=abc&state=${u.searchParams.get("state")}`);
    expect(cb.statusCode).toBe(302);
    expect(cb.headers.location).toBe("https://twin.test/settings/integrations?connected=google");
    const tokenCall = calls.find((c) => c.url.includes("oauth2.googleapis.com"))!;
    expect(String(tokenCall.init!.body)).toContain("code_verifier=");
    const conn = await store.getConnection("user-1", "google");
    expect(conn!.accessToken).not.toContain("g-access");
    expect(new TokenVault().open(conn!.accessToken)).toBe("g-access");
    // state is single-use
    expect((await a.inject(`/v1/integrations/google/callback?code=abc&state=${u.searchParams.get("state")}`)).statusCode).toBe(400);
    const next = (await a.inject({ url: "/v1/calendar/next", headers: auth })).json();
    expect(next.next.summary).toBe("Lab");
  });
  it("refreshes an expiring token", async () => {
    const v = new TokenVault();
    await store.upsertConnection({ userId: "user-1", provider: "google", accessToken: v.seal("old"), refreshToken: v.seal("r"), expiresAt: Date.now() + 1000 });
    const a = await app({ "https://oauth2.googleapis.com/token": { access_token: "new", expires_in: 3600 },
      "https://www.googleapis.com/calendar/v3/": { items: [] } });
    await a.inject({ url: "/v1/calendar/next", headers: auth });
    const ev = calls.find((c) => c.url.includes("calendar/v3"))!;
    expect((ev.init!.headers as any).authorization).toBe("Bearer new");
    expect(v.open((await store.getConnection("user-1", "google"))!.refreshToken!)).toBe("r"); // kept
  });
  it("blocks open redirects", async () => {
    const a = await app();
    const r = await a.inject({ method: "POST", url: "/v1/integrations/google/start", headers: auth, payload: { redirect: "https://evil.example" } });
    expect(r.statusCode).toBe(400);
  });
});

describe("oauth: jira and github tickets", () => {
  it("connects Jira, stores the cloud id, and reads an issue", async () => {
    const a = await app({
      "https://auth.atlassian.com/oauth/token": { access_token: "j", refresh_token: "jr", expires_in: 3600 },
      "https://api.atlassian.com/oauth/token/accessible-resources": [{ id: "cloud-1", url: "https://acme.atlassian.net" }],
      "https://api.atlassian.com/ex/jira/cloud-1/rest/api/3/issue/PAY-482": { key: "PAY-482", fields: { summary: "Coupon bug",
        description: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Expired coupons crash checkout" }] }] } } },
    });
    const s = new URL((await a.inject({ method: "POST", url: "/v1/integrations/atlassian/start", headers: auth, payload: {} })).json().url);
    expect(s.searchParams.get("audience")).toBe("api.atlassian.com");
    await a.inject(`/v1/integrations/atlassian/callback?code=c&state=${s.searchParams.get("state")}`);
    const r = (await a.inject({ url: "/v1/tickets/PAY-482", headers: auth })).json();
    expect(r.ticket).toMatchObject({ title: "Coupon bug", body: "Expired coupons crash checkout" });
    expect(r.steps[0]).toBe("Create branch pay-482 and reproduce: Coupon bug");
  });
  it("reads a GitHub PR", async () => {
    await store.upsertConnection({ userId: "user-1", provider: "github", accessToken: new TokenVault().seal("gh") });
    const a = await app({ "https://api.github.com/repos/acme/app/issues/12": { number: 12, title: "Dark mode", body: "x", pull_request: {} } });
    const r = (await a.inject({ url: "/v1/tickets/" + encodeURIComponent("acme/app#12"), headers: auth })).json();
    expect(r.ticket.kind).toBe("pull request");
  });
  it("says when a service is not connected", async () => {
    const a = await app();
    expect((await a.inject({ url: "/v1/tickets/PAY-1", headers: auth })).statusCode).toBe(409);
  });
});

describe("campus", () => {
  it("is admin-only and group-only", async () => {
    const a = await app();
    expect((await a.inject({ url: "/v1/campus/summary", headers: auth })).statusCode).toBe(403);
    for (let i = 0; i < 12; i++) await store.addSession({ id: "s" + i, userId: "u" + i, orgId: "uni", startedAt: Date.now(), focusedMin: 20, stepsDone: 1, kind: "task", group: "Year 1" });
    await store.addSession({ id: "x", userId: "solo", orgId: "uni", startedAt: Date.now(), focusedMin: 50, stepsDone: 1, kind: "task", group: "PhD" });
    const admin = { authorization: `Bearer ${await devToken("test-secret", "admin-1", { org: "uni", role: "admin" })}` };
    const r = (await a.inject({ url: "/v1/campus/summary", headers: admin })).json();
    expect(r.byGroup).toEqual([{ group: "Year 1", members: 12, value: 20 }, { group: "PhD", hidden: true }]);
    expect(JSON.stringify(r)).not.toMatch(/solo|u\d/);
  });
});

describe("dev sign-in", () => {
  it("issues a working token in development", async () => {
    const a = await app();
    const r = (await a.inject({ method: "POST", url: "/v1/dev/session", payload: { name: "Ullas" } })).json();
    expect(r.userId).toMatch(/^dev-[0-9a-f]{12}$/);
    expect((await a.inject({ url: "/v1/progress", headers: { authorization: `Bearer ${r.token}` } })).statusCode).toBe(200);
  });
  it("does not exist in production or with a real identity provider", async () => {
    for (const extra of [{ NODE_ENV: "production", DATABASE_URL: "postgres://x", TOKEN_KEY: Buffer.alloc(32).toString("base64"), JWT_SECRET: "a-real-secret" },
      { JWT_JWKS_URL: "https://idp.example/jwks.json" }]) {
      const cfg = loadConfig({ NODE_ENV: "test", JWT_SECRET: "test-secret", ...extra });
      const a = await buildApp({ config: cfg, store });
      expect((await a.inject({ method: "POST", url: "/v1/dev/session", payload: { name: "x" } })).statusCode).toBe(404);
    }
  });
});

describe("supabase claims", () => {
  it("reads org and admin role from app_metadata only", async () => {
    const { principalFrom } = await import("../src/auth.js");
    expect(principalFrom({ sub: "u", role: "authenticated", app_metadata: { org: "uni", twin_role: "admin" } }))
      .toEqual({ userId: "u", orgId: "uni", role: "admin" });
    expect(principalFrom({ sub: "u", role: "authenticated", user_metadata: { twin_role: "admin" } } as any).role).toBe("student");
  });
});

describe("audit log", () => {
  it("records connect, disconnect, export and delete without content", async () => {
    const a = await app({ "https://oauth2.googleapis.com/token": { access_token: "g", expires_in: 3600 } });
    const u = new URL((await a.inject({ method: "POST", url: "/v1/integrations/google/start", headers: auth, payload: {} })).json().url);
    await a.inject(`/v1/integrations/google/callback?code=c&state=${u.searchParams.get("state")}`);
    await a.inject({ method: "DELETE", url: "/v1/integrations/google", headers: auth });
    await a.inject({ url: "/v1/me/export", headers: auth });
    await a.inject({ method: "DELETE", url: "/v1/me", headers: auth });
    expect(store.audits.map((x) => x.action)).toEqual(["integration.connect", "integration.disconnect", "account.export", "account.delete"]);
    expect(store.audits.every((x) => x.userId === "user-1")).toBe(true);
  });
});
