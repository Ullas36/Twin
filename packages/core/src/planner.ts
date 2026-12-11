import type { Plan } from "./types.js";

type Rule = [RegExp, (t: string) => string[]];

const RULES: Rule[] = [
  [/\b(bug|fix|error|failing|test|crash|[A-Z][A-Z0-9]+-\d+|#\d+)\b/i, (t) => [
    `Reproduce it: ${t}`, "Write down the first error line", "Find the file that line points to",
    "Write a failing test that shows it", "Make the smallest change that passes", "Commit with a clear message"]],
  [/\b(essay|report|thesis|paper|write|draft|article)\b/i, () => [
    "Open a blank doc and write the title", "Write three ugly bullet points", "Turn the first bullet into two sentences",
    "Find one source for the second bullet", "Write the rest badly, fix later", "Read it once out loud"]],
  [/\b(study|revise|exam|jee|neet|physics|chemistry|maths?|chapter|lecture)\b/i, () => [
    "Open the chapter and read only the headings", "Do 3 easy questions", "Mark the one you got wrong",
    "Re-read just that part", "Do 3 harder questions", "Write one line on what tripped you"]],
  [/\b(email|inbox|reply|message)\b/i, () => [
    "Open the inbox and sort by oldest", "Reply to the shortest one first", "Archive anything that needs no reply",
    "Reply to the next two", "Write one line for anything you can't answer yet"]],
];

/** Deterministic, on-device planner. Always available; the fallback for every other planner. */
export function rulePlan(task: string): Plan {
  const t = task.trim();
  if (!t) throw new Error("empty task");
  for (const [re, f] of RULES) if (re.test(t)) return { steps: f(t), source: "rules" };
  return {
    steps: [`Open what you need for: ${t}`, "Do the smallest part you can finish in 2 minutes",
      "Do the next small part", "Check what is left and pick one", "Finish that one", "Write one line on where you stopped"],
    source: "rules",
  };
}

export interface PlanProvider {
  name: Plan["source"];
  plan(task: string, signal: AbortSignal): Promise<string[]>;
}

/** Validates model output: 1–7 non-empty short strings. */
export function cleanSteps(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const s = raw.map((x) => String(x ?? "").trim()).filter(Boolean).map((x) => x.slice(0, 120)).slice(0, 7);
  return s.length ? s : null;
}

/**
 * Tries each provider in order with a timeout, falls back to rules.
 * Never throws for a non-empty task: the user always gets a first step.
 */
export async function planWithFallback(task: string, providers: PlanProvider[], timeoutMs = 8000): Promise<Plan> {
  if (!task.trim()) throw new Error("empty task");
  for (const p of providers) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const steps = cleanSteps(await p.plan(task, ctrl.signal));
      if (steps) return { steps, source: p.name };
    } catch {
      /* try next */
    } finally {
      clearTimeout(timer);
    }
  }
  return rulePlan(task);
}

export const PLAN_PROMPT = (task: string, ctx = "") =>
  `Break this task into 5 to 7 tiny steps. The first must take under 2 minutes. Verb first, under 12 words each. ` +
  `Task: "${task.replace(/"/g, "'")}".${ctx} Return JSON {"steps":[string]}.`;
