import pg from "pg";
import type { AuditEvent, Connection, OAuthState, Provider, SessionRecord, Store } from "./types.js";

const ms = (d: Date | null) => (d ? d.getTime() : undefined);

export class PostgresStore implements Store {
  pool: pg.Pool;
  constructor(url: string, max = 10, caCert?: string) {
    // With a CA we verify the server certificate (Supabase, Neon, RDS). Without one, the
    // connection string's sslmode decides (local Docker Postgres has no TLS).
    const ssl = caCert ? { ca: caCert.replace(/\\n/g, "\n"), rejectUnauthorized: true } : undefined;
    let connectionString = url;
    if (caCert) { const u = new URL(url); u.searchParams.delete("sslmode"); connectionString = u.toString(); }
    this.pool = new pg.Pool({ connectionString, ssl, max, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000, statement_timeout: 5_000 });
  }
  async audit(e: AuditEvent) {
    await this.pool.query("INSERT INTO audit_log (user_id, action, target, ip) VALUES ($1,$2,$3,$4)", [e.userId, e.action, e.target ?? null, e.ip ?? null]);
  }
  async ping() { await this.pool.query("SELECT 1"); }
  async putState(s: OAuthState) {
    await this.pool.query(
      "INSERT INTO oauth_states (state,user_id,provider,verifier,redirect,expires_at) VALUES ($1,$2,$3,$4,$5,to_timestamp($6/1000.0))",
      [s.state, s.userId, s.provider, s.verifier, s.redirect, s.expiresAt]);
  }
  async takeState(state: string) {
    const r = await this.pool.query(
      "DELETE FROM oauth_states WHERE state=$1 AND expires_at > now() RETURNING user_id,provider,verifier,redirect,expires_at", [state]);
    const x = r.rows[0];
    return x ? { state, userId: x.user_id, provider: x.provider, verifier: x.verifier, redirect: x.redirect, expiresAt: x.expires_at.getTime() } : null;
  }
  async upsertConnection(c: Connection) {
    await this.pool.query(
      `INSERT INTO connections (user_id,provider,access_token,refresh_token,expires_at,meta,updated_at)
       VALUES ($1,$2,$3,$4,CASE WHEN $5::bigint IS NULL THEN NULL ELSE to_timestamp($5/1000.0) END,$6,now())
       ON CONFLICT (user_id,provider) DO UPDATE SET access_token=EXCLUDED.access_token,
         refresh_token=COALESCE(EXCLUDED.refresh_token, connections.refresh_token),
         expires_at=EXCLUDED.expires_at, meta=EXCLUDED.meta, updated_at=now()`,
      [c.userId, c.provider, c.accessToken, c.refreshToken ?? null, c.expiresAt ?? null, c.meta ?? {}]);
  }
  async getConnection(u: string, p: Provider) {
    const r = await this.pool.query("SELECT * FROM connections WHERE user_id=$1 AND provider=$2", [u, p]);
    const x = r.rows[0];
    return x ? { userId: u, provider: p, accessToken: x.access_token, refreshToken: x.refresh_token ?? undefined,
      expiresAt: ms(x.expires_at), meta: x.meta } : null;
  }
  async listConnections(u: string) {
    return (await this.pool.query("SELECT provider FROM connections WHERE user_id=$1", [u])).rows.map((r) => r.provider);
  }
  async deleteConnection(u: string, p: Provider) { await this.pool.query("DELETE FROM connections WHERE user_id=$1 AND provider=$2", [u, p]); }
  async addSession(s: SessionRecord) {
    await this.pool.query(
      "INSERT INTO sessions (id,user_id,task,started_at,focused_min,steps_done,kind,grp,org_id) VALUES ($1,$2,$3,to_timestamp($4/1000.0),$5,$6,$7,$8,$9)",
      [s.id, s.userId, s.task ?? null, s.startedAt, s.focusedMin, s.stepsDone, s.kind, s.group ?? null, s.orgId ?? null]);
  }
  private map = (x: any): SessionRecord => ({ id: x.id, userId: x.user_id, task: x.task ?? undefined, startedAt: x.started_at.getTime(),
    focusedMin: x.focused_min, stepsDone: x.steps_done, kind: x.kind, group: x.grp ?? undefined, orgId: x.org_id ?? undefined });
  async listSessions(u: string, since: number) {
    return (await this.pool.query("SELECT * FROM sessions WHERE user_id=$1 AND started_at >= to_timestamp($2/1000.0) ORDER BY started_at DESC LIMIT 1000", [u, since])).rows.map(this.map);
  }
  async orgSessions(o: string, since: number) {
    return (await this.pool.query("SELECT * FROM sessions WHERE org_id=$1 AND started_at >= to_timestamp($2/1000.0)", [o, since])).rows.map(this.map);
  }
  async deleteUser(u: string) {
    const c = await this.pool.connect();
    try {
      await c.query("BEGIN");
      // audit_log is kept as a security record; it holds no task text or tokens.
      for (const t of ["sessions", "connections", "oauth_states"]) await c.query(`DELETE FROM ${t} WHERE user_id=$1`, [u]);
      await c.query("COMMIT");
    } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  }
  async close() { await this.pool.end(); }
}
