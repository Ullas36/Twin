const assert = require("assert"); const { plan, rulePlan } = require("../src/planner");
(async () => {
  // Ollama not running: falls back to rules
  const down = async () => { throw new Error("ECONNREFUSED"); };
  let r = await plan("PAY-482 checkout fails", { fetchImpl: down });
  assert.equal(r.source, "rules"); assert.match(r.steps[0], /Reproduce/);
  // Ollama answers
  const up = async () => ({ ok: true, json: async () => ({ response: JSON.stringify({ steps: ["Open the doc", "Write the title"] }) }) });
  r = await plan("write essay", { fetchImpl: up });
  assert.equal(r.source, "local-model"); assert.deepEqual(r.steps, ["Open the doc", "Write the title"]);
  // Ollama returns junk: falls back
  const junk = async () => ({ ok: true, json: async () => ({ response: "not json" }) });
  r = await plan("revise JEE physics", { fetchImpl: junk });
  assert.equal(r.source, "rules"); assert.match(r.steps[0], /headings/);
  assert.equal(rulePlan("clean my room").steps.length, 6);
  await assert.rejects(plan("  "));
  console.log("planner: 5 checks passed");
})().catch(e => { console.error(e); process.exit(1); });
