import type { CalendarEvent } from "./types.js";

/** Minimal RFC 5545 reader: VEVENT DTSTART + SUMMARY, with line unfolding. */
export function parseICS(txt: string): CalendarEvent[] {
  const lines = txt.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out: CalendarEvent[] = [];
  let cur: Partial<CalendarEvent> | null = null;
  for (const l of lines) {
    if (l === "BEGIN:VEVENT") cur = {};
    else if (l === "END:VEVENT") {
      if (cur?.start !== undefined) out.push({ start: cur.start, summary: cur.summary ?? "Event", source: "ics" });
      cur = null;
    } else if (cur) {
      const m = l.match(/^DTSTART[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
      if (m) {
        const [, Y, M, D, h = "09", mi = "00", s = "00", z] = m;
        cur.start = z ? Date.UTC(+Y!, +M! - 1, +D!, +h, +mi, +s) : new Date(+Y!, +M! - 1, +D!, +h, +mi, +s).getTime();
      } else if (l.startsWith("SUMMARY")) cur.summary = l.slice(l.indexOf(":") + 1).replace(/\\,/g, ",").slice(0, 80);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
