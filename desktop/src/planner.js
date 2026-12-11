// Plans a task into small steps. Tries a local model (Ollama) first, then the
// built-in rule planner. Nothing leaves the computer either way.
const OLLAMA = process.env.TWIN_OLLAMA_URL || "http://127.0.0.1:11434";
const MODEL = process.env.TWIN_MODEL || "llama3.2:3b";

const RULES = [
  [/\b(bug|fix|error|failing|test|crash|[A-Z][A-Z0-9]+-\d+)\b/i, t => [
    `Reproduce it: ${t}`, "Write down the first error line", "Find the file that line points to",
    "Write a failing test that shows it", "Make the smallest change that passes", "Commit with a clear message"]],
  [/\b(essay|report|thesis|chapter|paper|write|draft)\b/i, t => [
    "Open a blank doc and write the title", "Write three ugly bullet points", "Turn the first bullet into two sentences",
    "Find one source for the second bullet", "Write the rest badly, fix later", "Read it once out loud"]],
  [/\b(study|revise|exam|jee|physics|chemistry|maths?|chapter)\b/i, t => [
    "Open the chapter and read only the headings", "Do 3 easy questions", "Mark the one you got wrong",
    "Re-read just that part", "Do 3 harder questions", "Write one line on what tripped you"]],
];
function rulePlan(task) {
  const t = task.trim();
  for (const [re, f] of RULES) if (re.test(t)) return { steps: f(t), source: "rules" };
  return { steps: [`Open what you need for: ${t}`, "Do the smallest part you can finish in 2 minutes",
    "Do the next small part", "Check what is left and pick one", "Finish that one", "Write one line on where you stopped"], source: "rules" };
}

async function ollamaPlan(task, { fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetchImpl(`${OLLAMA}/api/generate`, {
      method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, stream: false, format: "json",
        prompt: `Break this task into 5 to 7 tiny steps. The first must take under 2 minutes. Verb first, under 12 words each. Task: "${task}". Return JSON {"steps":[string]}.` }),
    });
    if (!r.ok) throw new Error("ollama " + r.status);
    const j = await r.json(); const steps = JSON.parse(j.response).steps;
    if (!Array.isArray(steps) || !steps.length) throw new Error("bad shape");
    return { steps: steps.map(String).slice(0, 7), source: "local-model" };
  } finally { clearTimeout(timer); }
}

async function plan(task, opts = {}) {
  if (!task || !task.trim()) throw new Error("empty task");
  try { return await ollamaPlan(task, opts); } catch { return rulePlan(task); }
}
module.exports = { plan, rulePlan, ollamaPlan };
