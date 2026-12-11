import type { AuditEvent, Connection, OAuthState, Provider, SessionRecord, Store } from "./types.js";

/** In-memory store for tests and local dev. Not for production (single process, no persistence). */
export class MemoryStore implements Store {
  states = new Map<string, OAuthState>();
  conns = new Map<string, Connection>();
  sessions: SessionRecord[] = [];
  audits: (AuditEvent & { at: number })[] = [];
  async audit(e: AuditEvent) { this.audits.push({ ...e, at: Date.now() }); }
  async ping() {}
  async putState(s: OAuthState) { this.states.set(s.state, s); }
  async takeState(state: string) {
    const s = this.states.get(state) ?? null;
    this.states.delete(state);
    return s && s.expiresAt > Date.now() ? s : null;
  }
  async upsertConnection(c: Connection) { this.conns.set(`${c.userId}:${c.provider}`, c); }
  async getConnection(u: string, p: Provider) { return this.conns.get(`${u}:${p}`) ?? null; }
  async listConnections(u: string) { return [...this.conns.values()].filter((c) => c.userId === u).map((c) => c.provider); }
  async deleteConnection(u: string, p: Provider) { this.conns.delete(`${u}:${p}`); }
  async addSession(s: SessionRecord) { this.sessions.push(s); }
  async listSessions(u: string, since: number) { return this.sessions.filter((s) => s.userId === u && s.startedAt >= since); }
  async orgSessions(o: string, since: number) { return this.sessions.filter((s) => s.orgId === o && s.startedAt >= since); }
  async deleteUser(u: string) {
    this.sessions = this.sessions.filter((s) => s.userId !== u);
    for (const k of [...this.conns.keys()]) if (k.startsWith(u + ":")) this.conns.delete(k);
  }
  async close() {}
}
