import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import type { CalendarEvent, Plan, Ticket } from "@twin/core";

const BASE = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? "http://localhost:8080";
const TOKEN = "twin.token";

export const setToken = (t: string) => SecureStore.setItemAsync(TOKEN, t);
export const clearToken = () => SecureStore.deleteItemAsync(TOKEN);

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await SecureStore.getItemAsync(TOKEN);
  if (!token) throw new Error("signed out");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const r = await fetch(BASE + path, { ...init, signal: ctrl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
    if (!r.ok) throw new Error(`${path} ${r.status}`);
    return r.status === 204 ? (undefined as T) : ((await r.json()) as T);
  } finally { clearTimeout(t); }
}

export const api = {
  plan: (task: string, kind: "task" | "ticket" = "task") => call<Plan>("/v1/plan", { method: "POST", body: JSON.stringify({ task, kind }) }),
  ticket: (ref: string) => call<{ ticket: Ticket; steps: string[] }>(`/v1/tickets/${encodeURIComponent(ref)}`),
  nextEvent: () => call<{ next: CalendarEvent | null }>("/v1/calendar/next"),
  integrations: () => call<{ id: string; label: string; connected: boolean }[]>("/v1/integrations"),
  startOAuth: (id: string) => call<{ url: string }>(`/v1/integrations/${id}/start`, { method: "POST", body: JSON.stringify({ redirect: "twin://settings" }) }),
  disconnect: (id: string) => call<void>(`/v1/integrations/${id}`, { method: "DELETE" }),
  logSession: (b: { task?: string; startedAt: number; focusedMin: number; stepsDone: number; kind: string }) =>
    call<{ id: string }>("/v1/sessions", { method: "POST", body: JSON.stringify(b) }),
};
