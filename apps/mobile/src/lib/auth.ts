import Constants from "expo-constants";
import { secure } from "./secure";
import { createAuth, type AuthTokens } from "@twin/core";

const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string; supabaseUrl?: string; supabaseAnonKey?: string };
export const API_URL = extra.apiUrl || "http://localhost:8080";
export const auth = createAuth({ apiUrl: API_URL, supabaseUrl: extra.supabaseUrl || undefined, supabaseAnonKey: extra.supabaseAnonKey || undefined });

const KEY = "twin.auth.v1";

export async function saveTokens(t: AuthTokens) { await secure.set(KEY, JSON.stringify(t)); }
export async function signOut() { await secure.del(KEY); }

/** Current tokens, refreshed if close to expiry. Null when signed out. */
export async function currentTokens(): Promise<AuthTokens | null> {
  const raw = await secure.get(KEY);
  if (!raw) return null;
  let t = JSON.parse(raw) as AuthTokens;
  if (auth.needsRefresh(t)) {
    try { t = await auth.refresh(t); await saveTokens(t); }
    catch { if (t.expiresAt < Date.now()) { await signOut(); return null; } }
  }
  return t;
}
