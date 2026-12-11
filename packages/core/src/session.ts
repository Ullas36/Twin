/** Focus session state machine shared by web, mobile and desktop. */
export type Phase = "idle" | "planned" | "working" | "paused" | "break" | "recap";

export interface SessionState {
  phase: Phase;
  task: string;
  steps: string[];
  i: number;
  done: string[];
  lengthMin: number;
  startedAt: number;
  focusedMs: number;
  lastResume: number;
  note?: string;
  mock: boolean;
}

export type SessionEvent =
  | { type: "PLAN"; task: string; steps: string[]; lengthMin: number; mock?: boolean }
  | { type: "START"; at: number }
  | { type: "STEP_DONE"; at: number }
  | { type: "PAUSE"; at: number; note?: string }
  | { type: "RESUME"; at: number }
  | { type: "BREAK"; at: number }
  | { type: "EXTEND"; minutes: number }
  | { type: "END"; at: number }
  | { type: "RESET" };

export const initialSession: SessionState = {
  phase: "idle", task: "", steps: [], i: 0, done: [], lengthMin: 25, startedAt: 0, focusedMs: 0, lastResume: 0, mock: false,
};

const bank = (s: SessionState, at: number) =>
  s.phase === "working" ? s.focusedMs + Math.max(0, at - s.lastResume) : s.focusedMs;

export function reduce(s: SessionState, e: SessionEvent): SessionState {
  switch (e.type) {
    case "PLAN":
      return { ...initialSession, phase: "planned", task: e.task, steps: e.steps, lengthMin: e.lengthMin, mock: !!e.mock };
    case "START":
      return s.phase === "planned" ? { ...s, phase: "working", startedAt: e.at, lastResume: e.at } : s;
    case "STEP_DONE": {
      if (s.phase !== "working" || s.mock) return s;
      const cur = s.steps[s.i];
      return { ...s, done: cur ? [...s.done, cur] : s.done, i: Math.min(s.i + 1, s.steps.length) };
    }
    case "PAUSE":
    case "BREAK":
      return s.phase === "working"
        ? { ...s, phase: e.type === "PAUSE" ? "paused" : "break", focusedMs: bank(s, e.at), note: e.type === "PAUSE" ? e.note : s.note }
        : s;
    case "RESUME":
      return s.phase === "paused" || s.phase === "break" ? { ...s, phase: "working", lastResume: e.at } : s;
    case "EXTEND":
      return s.mock ? s : { ...s, lengthMin: s.lengthMin + e.minutes };
    case "END":
      return s.phase === "idle" || s.phase === "recap" ? s : { ...s, phase: "recap", focusedMs: bank(s, e.at) };
    case "RESET":
      return initialSession;
  }
}

/** Seconds left on the clock, counting only focused time. */
export function secondsLeft(s: SessionState, now: number): number {
  return Math.max(0, Math.round(s.lengthMin * 60 - bank(s, now) / 1000));
}

export const currentStep = (s: SessionState) => s.steps[s.i] ?? null;
