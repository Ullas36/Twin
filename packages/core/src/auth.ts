/**
 * Email one-time-code sign-in against Supabase Auth (GoTrue REST API), with no SDK so it
 * runs the same on web, React Native and Node. In local dev, when no Supabase project
 * is configured, `devSignIn` asks the Twin API for a short-lived dev token instead.
 */
export interface AuthTokens { accessToken: string; refreshToken?: string; expiresAt: number; userId: string; email?: string }

type Fetch = typeof fetch;

export interface AuthConfig { supabaseUrl?: string; supabaseAnonKey?: string; apiUrl: string }

async function json<T>(r: Response): Promise<T> {
  const j = (await r.json().catch(() => ({}))) as T & { error_description?: string; msg?: string; error?: string };
  if (!r.ok) throw new Error(j.error_description || j.msg || j.error || `auth ${r.status}`);
  return j;
}

interface GoTrueSession { access_token: string; refresh_token: string; expires_in: number; user: { id: string; email?: string } }

const toTokens = (s: GoTrueSession, now: number): AuthTokens => ({
  accessToken: s.access_token, refreshToken: s.refresh_token, expiresAt: now + s.expires_in * 1000, userId: s.user.id, email: s.user.email,
});

export function createAuth(cfg: AuthConfig, f: Fetch = fetch, now: () => number = Date.now) {
  const supa = cfg.supabaseUrl && cfg.supabaseAnonKey;
  const h = { "content-type": "application/json", apikey: cfg.supabaseAnonKey ?? "" };
  return {
    /** "supabase" in staging/prod; "dev" when only the local API is available. */
    mode: (supa ? "supabase" : "dev") as "supabase" | "dev",

    /** Step 1: email a 6-digit code. */
    async sendCode(email: string): Promise<void> {
      if (!supa) throw new Error("email sign-in is not configured");
      await json(await f(`${cfg.supabaseUrl}/auth/v1/otp`, { method: "POST", headers: h, body: JSON.stringify({ email, create_user: true }) }));
    },

    /** Step 2: trade the code for tokens. */
    async verifyCode(email: string, code: string): Promise<AuthTokens> {
      if (!supa) throw new Error("email sign-in is not configured");
      const s = await json<GoTrueSession>(await f(`${cfg.supabaseUrl}/auth/v1/verify`, {
        method: "POST", headers: h, body: JSON.stringify({ type: "email", email, token: code.trim() }) }));
      return toTokens(s, now());
    },

    async refresh(t: AuthTokens): Promise<AuthTokens> {
      if (!supa || !t.refreshToken) throw new Error("cannot refresh");
      const s = await json<GoTrueSession>(await f(`${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST", headers: h, body: JSON.stringify({ refresh_token: t.refreshToken }) }));
      return toTokens(s, now());
    },

    /** Local development only. The API refuses this in production. */
    async devSignIn(name: string): Promise<AuthTokens> {
      const r = await json<{ token: string; userId: string; expiresIn: number }>(await f(`${cfg.apiUrl}/v1/dev/session`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) }));
      return { accessToken: r.token, expiresAt: now() + r.expiresIn * 1000, userId: r.userId };
    },

    /** True when the access token expires within 2 minutes. */
    needsRefresh: (t: AuthTokens) => t.expiresAt - now() < 120_000,
  };
}

export type AuthClient = ReturnType<typeof createAuth>;
