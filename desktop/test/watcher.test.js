const assert = require("assert"); const { classify, createWatcher } = require("../src/watcher");
assert.equal(classify({ owner: { name: "Code" }, title: "main.ts" }, ["Code"]), "work");
assert.equal(classify({ owner: { name: "Chrome" }, title: "Instagram" }, ["Code"]), "drift");
assert.equal(classify(null, ["Code"]), "unknown");
(async () => {
  let t = 0, cur = { owner: { name: "Chrome" }, title: "Reels" }; const seen = [];
  const w = createWatcher({ getWindow: async () => cur, workList: () => ["Code"], onChange: s => seen.push(s.state), now: () => t, driftAfterMs: 90000 });
  await w.tick(); t = 60000; await w.tick(); t = 91000; await w.tick(); t = 120000; await w.tick();
  cur = { owner: { name: "Code" }, title: "x" }; await w.tick();
  assert.deepEqual(seen, ["drift", "nudge", "work"]);
  console.log("watcher: 4 checks passed");
})().catch(e => { console.error(e); process.exit(1); });
