import type { Config } from "../config.js";
import type { Provider } from "../store/types.js";

export interface ProviderSpec {
  id: Provider;
  label: string;
  authUrl: string;
  tokenUrl: string;
  /** Least privilege: read-only scopes only. */
  scopes: string[];
  pkce: boolean;
  tokenBody: "form" | "json";
  extraAuthParams?: Record<string, string>;
  clientId?: string;
  clientSecret?: string;
}

export function providers(c: Config): Record<Provider, ProviderSpec> {
  return {
    google: {
      id: "google", label: "Google Calendar",
      authUrl: "https://accounts.google.com/o/oauth2/v2/auth", tokenUrl: "https://oauth2.googleapis.com/token",
      scopes: ["https://www.googleapis.com/auth/calendar.events.readonly"], pkce: true, tokenBody: "form",
      extraAuthParams: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
      clientId: c.GOOGLE_CLIENT_ID, clientSecret: c.GOOGLE_CLIENT_SECRET,
    },
    microsoft: {
      id: "microsoft", label: "Outlook Calendar",
      authUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
      tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
      scopes: ["offline_access", "Calendars.Read"], pkce: true, tokenBody: "form",
      clientId: c.MICROSOFT_CLIENT_ID, clientSecret: c.MICROSOFT_CLIENT_SECRET,
    },
    atlassian: {
      id: "atlassian", label: "Jira",
      authUrl: "https://auth.atlassian.com/authorize", tokenUrl: "https://auth.atlassian.com/oauth/token",
      scopes: ["read:jira-work", "offline_access"], pkce: false, tokenBody: "json",
      extraAuthParams: { audience: "api.atlassian.com", prompt: "consent" },
      clientId: c.ATLASSIAN_CLIENT_ID, clientSecret: c.ATLASSIAN_CLIENT_SECRET,
    },
    github: {
      id: "github", label: "GitHub",
      authUrl: "https://github.com/login/oauth/authorize", tokenUrl: "https://github.com/login/oauth/access_token",
      // "repo" is needed to read private-repo issues. Move to a GitHub App with issues:read before GA (see docs/adr/0004).
      scopes: ["repo"], pkce: false, tokenBody: "form",
      clientId: c.GITHUB_CLIENT_ID, clientSecret: c.GITHUB_CLIENT_SECRET,
    },
  };
}

export const enabled = (p: ProviderSpec) => !!(p.clientId && p.clientSecret);
