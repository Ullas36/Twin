export type Provider = "google" | "microsoft" | "atlassian" | "github";

export interface Connection {
  userId: string;
  provider: Provider;
  /** sealed with TokenVault */
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  /** provider-specific, e.g. Atlassian cloudId */
  meta?: Record<string, string>;
}

export interface OAuthState { state: string; userId: string; provider: Provider; verifier: string; redirect: string; expiresAt: number }

export interface SessionRecord {
  id: string;
  userId: string;
  /** Task text is optional: clients in Private mode never send it. */
  task?: string;
  startedAt: number;
  focusedMin: number;
  stepsDone: number;
  kind: "task" | "ticket" | "jee" | "mock";
  /** Optional campus grouping, chosen by the student (e.g. "Year 1"). */
  group?: string;
  orgId?: string;
}

export interface AuditEvent {
  userId: string;
  action: "integration.connect" | "integration.disconnect" | "account.export" | "account.delete" | "campus.summary";
  target?: string;
  ip?: string;
}

export interface Store {
  /** Append-only security log. Never contains task text or tokens. */
  audit(e: AuditEvent): Promise<void>;
  ping(): Promise<void>;
  putState(s: OAuthState): Promise<void>;
  takeState(state: string): Promise<OAuthState | null>;
  upsertConnection(c: Connection): Promise<void>;
  getConnection(userId: string, p: Provider): Promise<Connection | null>;
  listConnections(userId: string): Promise<Provider[]>;
  deleteConnection(userId: string, p: Provider): Promise<void>;
  addSession(s: SessionRecord): Promise<void>;
  listSessions(userId: string, since: number): Promise<SessionRecord[]>;
  orgSessions(orgId: string, since: number): Promise<SessionRecord[]>;
  /** Right to erasure: removes every row for the user. */
  deleteUser(userId: string): Promise<void>;
  close(): Promise<void>;
}
