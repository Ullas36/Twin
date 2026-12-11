import type { CalendarEvent } from "@twin/core";
import type { Fetch } from "./oauth.js";

/** Google Calendar: events in [from, to), recurring events expanded. */
export async function googleEvents(token: string, from: number, to: number, f: Fetch = fetch): Promise<CalendarEvent[]> {
  const q = new URLSearchParams({ timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(),
    singleEvents: "true", orderBy: "startTime", maxResults: "50", fields: "items(summary,start)" });
  const r = await f(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${q}`, { headers: { authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`google calendar ${r.status}`);
  const j = (await r.json()) as { items?: { summary?: string; start?: { dateTime?: string; date?: string } }[] };
  return (j.items ?? []).flatMap((e) => {
    const s = e.start?.dateTime ?? (e.start?.date ? e.start.date + "T00:00:00Z" : null);
    return s ? [{ start: Date.parse(s), summary: (e.summary ?? "Busy").slice(0, 80), source: "google" as const }] : [];
  });
}

/** Microsoft Graph calendarView, times requested in UTC. */
export async function microsoftEvents(token: string, from: number, to: number, f: Fetch = fetch): Promise<CalendarEvent[]> {
  const q = new URLSearchParams({ startDateTime: new Date(from).toISOString(), endDateTime: new Date(to).toISOString(),
    $select: "subject,start", $orderby: "start/dateTime", $top: "50" });
  const r = await f(`https://graph.microsoft.com/v1.0/me/calendarView?${q}`, {
    headers: { authorization: `Bearer ${token}`, prefer: 'outlook.timezone="UTC"' } });
  if (!r.ok) throw new Error(`microsoft calendar ${r.status}`);
  const j = (await r.json()) as { value?: { subject?: string; start?: { dateTime?: string } }[] };
  return (j.value ?? []).flatMap((e) => e.start?.dateTime
    ? [{ start: Date.parse(e.start.dateTime.replace(/(\.\d+)?$/, "Z")), summary: (e.subject ?? "Busy").slice(0, 80), source: "microsoft" as const }]
    : []);
}
