import type { CalendarEvent } from "./types.js";

export const WARN_BEFORE_MIN = 8;

/** The next event after `now` within `horizonMs` (default 7 days). */
export function nextHardStop(events: CalendarEvent[], now: number, horizonMs = 7 * 864e5): CalendarEvent | null {
  return events.filter((e) => e.start > now && e.start <= now + horizonMs).sort((a, b) => a.start - b.start)[0] ?? null;
}

/** Whole minutes left before an event, never negative. */
export const minutesUntil = (e: CalendarEvent, now: number) => Math.max(0, Math.floor((e.start - now) / 60000));

/** Session length that ends before the next hard stop, leaving a few minutes to save your place. */
export function fitSession(wantMin: number, e: CalendarEvent | null, now: number): number {
  if (!e) return wantMin;
  const left = minutesUntil(e, now) - WARN_BEFORE_MIN;
  return Math.max(5, Math.min(wantMin, left));
}

export const shouldWarn = (e: CalendarEvent | null, now: number) =>
  !!e && minutesUntil(e, now) <= WARN_BEFORE_MIN && e.start > now;
