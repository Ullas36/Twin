import { randomToken, sha256b64url, type TokenVault } from "../crypto.js";
import type { Connection, Provider, Store } from "../store/types.js";
import type { ProviderSpec } from "./providers.js";

export type Fetch = typeof fetch;

export class OAuthError extends Error {
  constructor(msg: string, public status = 400) { super(msg); }
}

interface TokenResponse { access_token: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string }

export class OAuthService {
  constructor(
    private store: Store,
    private vault: TokenVault,
    private specs: Record<Provider, ProviderSpec>,
    private publicUrl: string,
    private fetchImpl: Fetch = fetch,
  ) {}

  callbackUrl = (p: Provider) => `${this.publicUrl}/v1/integrations/${p}/callback`;

  async start(userId: string, p: Provider, redirect: string): Promise<string> {
    const spec = this.specs[p];
    if (!spec.clientId) throw new OAuthError(`${spec.label} is not configured`, 404);
    const state = randomToken(), verifier = randomToken(48);
    await this.store.putState({ state, userId, provider: p, verifier, redirect, expiresAt: Date.now() + 10 * 60_000 });
    const q = new URLSearchParams({
      client_id: spec.clientId, redirect_uri: this.callbackUrl(p), response_type: "code",
      scope: spec.scopes.join(" "), state, ...spec.extraAuthParams,
    });
    if (spec.pkce) { q.set("code_challenge", sha256b64url(verifier)); q.set("code_challenge_method", "S256"); }
    return `${spec.authUrl}?${q}`;
  }

  private async token(spec: ProviderSpec, params: Record<string, string>): Promise<TokenResponse> {
    const body = { client_id: spec.clientId!, client_secret: spec.clientSecret!, ...params };
    const r = await this.fetchImpl(spec.tokenUrl, {
      method: "POST",
      headers: { accept: "application/json", "content-type": spec.tokenBody === "json" ? "application/json" : "application/x-www-form-urlencoded" },
      body: spec.tokenBody === "json" ? JSON.stringify(body) : new URLSearchParams(body).toString(),
    });
    const j = (await r.json().catch(() => ({}))) as TokenResponse;
    if (!r.ok || j.error || !j.access_token) throw new OAuthError(`token exchange failed: ${j.error ?? r.status}`, 502);
    return j;
  }

  /** Handles the provider redirect. Returns where to send the browser next. */
  async callback(p: Provider, code: string, state: string): Promise<{ redirect: string; userId: string }> {
    const st = await this.store.takeState(state);
    if (!st || st.provider !== p) throw new OAuthError("invalid or expired state");
    const spec = this.specs[p];
    const t = await this.token(spec, {
      grant_type: "authorization_code", code, redirect_uri: this.callbackUrl(p), ...(spec.pkce ? { code_verifier: st.verifier } : {}),
    });
    const meta: Record<string, string> = {};
    if (p === "atlassian") {
      const r = await this.fetchImpl("https://api.atlassian.com/oauth/token/accessible-resources", {
        headers: { authorization: `Bearer ${t.access_token}`, accept: "application/json" },
      });
      const sites = (await r.json()) as { id: string; url: string }[];
      if (!sites[0]) throw new OAuthError("no Jira site on this account", 400);
      meta.cloudId = sites[0].id; meta.siteUrl = sites[0].url;
    }
    await this.store.upsertConnection(this.seal(st.userId, p, t, meta));
    return { redirect: st.redirect, userId: st.userId };
  }

  private seal(userId: string, p: Provider, t: TokenResponse, meta?: Record<string, string>): Connection {
    return {
      userId, provider: p, accessToken: this.vault.seal(t.access_token),
      refreshToken: t.refresh_token ? this.vault.seal(t.refresh_token) : undefined,
      expiresAt: t.expires_in ? Date.now() + t.expires_in * 1000 : undefined, meta,
    };
  }

  /** Returns a usable access token, refreshing it if it expires within a minute. */
  async accessToken(userId: string, p: Provider): Promise<{ token: string; meta: Record<string, string> }> {
    const c = await this.store.getConnection(userId, p);
    if (!c) throw new OAuthError(`${this.specs[p].label} is not connected`, 409);
    if (c.expiresAt && c.expiresAt < Date.now() + 60_000) {
      if (!c.refreshToken) throw new OAuthError(`${this.specs[p].label} needs to be reconnected`, 409);
      const t = await this.token(this.specs[p], { grant_type: "refresh_token", refresh_token: this.vault.open(c.refreshToken) });
      const next = this.seal(userId, p, t, c.meta);
      // Most providers omit refresh_token on refresh: keep the one we have.
      if (!next.refreshToken) next.refreshToken = c.refreshToken;
      await this.store.upsertConnection(next);
      return { token: t.access_token, meta: c.meta ?? {} };
    }
    return { token: this.vault.open(c.accessToken), meta: c.meta ?? {} };
  }
}
