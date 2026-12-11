import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { PostgresStore } from "../src/store/postgres.js";

// Runs against a real Postgres when DATABASE_URL is set (CI job "postgres-integration").
const url = process.env.DATABASE_URL;

describe.skipIf(!url)("PostgresStore", () => {
  let s: PostgresStore;
  const u = "pg-" + randomUUID();
  beforeAll(() => { s = new PostgresStore(url!); });
  afterAll(async () => { await s.deleteUser(u); await s.close(); });

  it("oauth state is single-use and expires", async () => {
    await s.putState({ state: "st-" + u, userId: u, provider: "google", verifier: "v", redirect: "https://x", expiresAt: Date.now() + 60000 });
    expect((await s.takeState("st-" + u))?.verifier).toBe("v");
    expect(await s.takeState("st-" + u)).toBeNull();
    await s.putState({ state: "old-" + u, userId: u, provider: "google", verifier: "v", redirect: "https://x", expiresAt: Date.now() - 1 });
    expect(await s.takeState("old-" + u)).toBeNull();
  });

  it("upsert keeps the refresh token when a refresh omits it", async () => {
    await s.upsertConnection({ userId: u, provider: "google", accessToken: "a1", refreshToken: "r1", expiresAt: Date.now() + 1000, meta: { x: "1" } });
    await s.upsertConnection({ userId: u, provider: "google", accessToken: "a2" });
    const c = await s.getConnection(u, "google");
    expect(c).toMatchObject({ accessToken: "a2", refreshToken: "r1" });
    expect(await s.listConnections(u)).toEqual(["google"]);
  });

  it("sessions round-trip, org query, and erasure", async () => {
    const t = Date.now() - 5000;
    await s.addSession({ id: randomUUID(), userId: u, startedAt: t, focusedMin: 25, stepsDone: 2, kind: "jee", orgId: "org-" + u, group: "Year 1" });
    expect((await s.listSessions(u, t - 1))[0]).toMatchObject({ focusedMin: 25, kind: "jee", group: "Year 1" });
    expect(await s.orgSessions("org-" + u, t - 1)).toHaveLength(1);
    await s.deleteUser(u);
    expect(await s.listSessions(u, 0)).toHaveLength(0);
    expect(await s.getConnection(u, "google")).toBeNull();
  });
});

describe.skipIf(!url)("PostgresStore security", () => {
  it("writes audit rows and keeps them after account deletion", async () => {
    const s = new PostgresStore(url!);
    const u = "audit-" + randomUUID();
    await s.audit({ userId: u, action: "account.delete", ip: "203.0.113.7" });
    await s.deleteUser(u);
    const r = await s.pool.query("SELECT action, host(ip) AS ip FROM audit_log WHERE user_id=$1", [u]);
    expect(r.rows).toEqual([{ action: "account.delete", ip: "203.0.113.7" }]);
    await s.pool.query("DELETE FROM audit_log WHERE user_id=$1", [u]);
    await s.close();
  });
  it("row-level security is on for every table", async () => {
    const s = new PostgresStore(url!);
    const r = await s.pool.query("SELECT relname FROM pg_class WHERE relname = ANY($1) AND relrowsecurity", [["oauth_states", "connections", "sessions", "audit_log"]]);
    expect(r.rows.map((x) => x.relname).sort()).toEqual(["audit_log", "connections", "oauth_states", "sessions"]);
    await s.close();
  });
});
