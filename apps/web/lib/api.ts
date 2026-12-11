import type { CalendarEvent, Plan } from "@twin/core";

import { API_URL as BASE, currentTokens } from "./auth";

export async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = (await currentTokens())?.accessToken;
  if (!token) throw new Error("signed out");
  const r = await fetch(BASE + path, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return r.status === 204 ? (undefined as T) : r.json();
}

export const api = {
  plan: (task: string) => call<Plan>("/v1/plan", { method: "POST", body: JSON.stringify({ task }) }),
  nextEvent: () => call<{ next: CalendarEvent | null }>("/v1/calendar/next"),
  integrations: () => call<{ id: string; label: string; connected: boolean }[]>("/v1/integrations"),
  startOAuth: (id: string) => call<{ url: string }>(`/v1/integrations/${id}/start`, { method: "POST", body: JSON.stringify({ redirect: location.origin + "/settings/integrations" }) }),
  disconnect: (id: string) => call<void>(`/v1/integrations/${id}`, { method: "DELETE" }),
};
