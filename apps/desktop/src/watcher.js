// Watches which app is in front, on this computer only. Window titles are
// matched against the user's "counts as work" list and then thrown away.
// Only "work" / "drift" / "unknown" ever reaches the companion.
function classify(win, workList) {
  if (!win) return "unknown";
  const hay = `${win.owner?.name || ""} ${win.title || ""}`.toLowerCase();
  return workList.some(w => hay.includes(w.toLowerCase())) ? "work" : "drift";
}

function createWatcher({ getWindow, workList, onChange, intervalMs = 3000, driftAfterMs = 90000, now = Date.now }) {
  let state = "unknown", driftSince = null, timer = null, nudged = false;
  async function tick() {
    let win = null; try { win = await getWindow(); } catch {}
    const s = classify(win, workList());
    if (s === "drift") { if (driftSince === null) driftSince = now(); }
    else { driftSince = null; nudged = false; }
    if (s !== state) { state = s; onChange({ state: s }); }
    if (s === "drift" && !nudged && now() - driftSince >= driftAfterMs) { nudged = true; onChange({ state: "nudge" }); }
  }
  return { start() { timer = setInterval(tick, intervalMs); tick(); }, stop() { clearInterval(timer); }, tick };
}
module.exports = { classify, createWatcher };
