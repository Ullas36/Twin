import { createAuth, type AuthTokens } from "@twin/core";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
export const auth = createAuth({
  apiUrl: API_URL,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
});

// sessionStorage: cleared when the tab closes, never sent with requests automatically (no CSRF surface).
const KEY = "twin.auth.v1";
export const saveTokens = (t: AuthTokens) => sessionStorage.setItem(KEY, JSON.stringify(t));
export const signOut = () => sessionStorage.removeItem(KEY);

export async function currentTokens(): Promise<AuthTokens | null> {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  let t = JSON.parse(raw) as AuthTokens;
  if (auth.needsRefresh(t)) {
    try { t = await auth.refresh(t); saveTokens(t); } catch { if (t.expiresAt < Date.now()) { signOut(); return null; } }
  }
  return t;
}
