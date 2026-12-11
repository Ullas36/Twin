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
