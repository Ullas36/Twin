/** The companion's personalities and what it says. Shared by web, phone and desktop. */
export type Pose = "idle" | "work" | "nudge" | "break" | "paused" | "happy";

export interface Style { hi: string; check: (s: string) => string; nudge: (s: string) => string; done: string }

export const STYLES: Record<string, Style> = {
  "Calm Librarian": { hi: "Okay. Just this one step. I'm working on mine too.", check: (s) => `Still on: ${s}?`, nudge: (s) => `Welcome back. We were on: ${s}`, done: "Nice. That's started." },
  "Hype Friend": { hi: "Let's go! Tiny step, then we ride the momentum.", check: (s) => `How's ${s} going?`, nudge: (s) => `Hey, you're back! We were on: ${s}`, done: "Yes! Look at you go." },
  "Dry Wit": { hi: "Fine. I'll pretend my spreadsheet is fascinating too.", check: (s) => `Status report on ${s}? Mine is going badly.`, nudge: (s) => `The internet will still be there. We were on: ${s}`, done: "Shockingly competent. Next." },
  "Yaar (Hinglish)": { hi: "Chal yaar, bas ek chhota step. Main bhi apna kaam kar raha hoon.", check: (s) => `Sab theek? Abhi bhi: ${s}?`, nudge: (s) => `Wapas aa gaye! Hum yahan the: ${s}`, done: "Badhiya! Ho gaya start." },
  Silent: { hi: "", check: (s) => `Still on: ${s}?`, nudge: (s) => `We were on: ${s}`, done: "" },
};

export const STYLE_NAMES = Object.keys(STYLES);
export const GREETING = "Hi. What's the thing you keep putting off? Start small, I'll sit with you.";

export const POSE_LABEL: Record<Pose, string> = {
  idle: "Waiting for your task", work: "Working beside you", nudge: "Saving your place", break: "On a break",
  paused: "Paused, holding your place", happy: "Session done",
};

export const EXAMPLES = ["Chapter 3 lit review", "PRD feedback in 15 minutes", "reply to the client email", "fix the kerning on the logo"];
