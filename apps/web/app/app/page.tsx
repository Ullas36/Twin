"use client";
import { useEffect, useReducer, useState } from "react";
import { currentStep, initialSession, reduce, rulePlan, secondsLeft, shouldWarn, type CalendarEvent } from "@twin/core";
import { api } from "../../lib/api";
import { currentTokens } from "../../lib/auth";

const LENGTHS = [10, 15, 25, 50];
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function FocusApp() {
  const [s, send] = useReducer(reduce, initialSession);
  const [task, setTask] = useState("");
  const [len, setLen] = useState(25);
  const [priv, setPriv] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [stop, setStop] = useState<CalendarEvent | null>(null);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (s.phase === "working" && !priv) api.nextEvent().then((r) => setStop(r.next)).catch(() => {}); }, [s.phase, priv]);
  useEffect(() => {
    // Drift on the web = the tab was hidden. Just note it; the desktop app does real window detection.
    const h = () => { if (document.hidden && s.phase === "working") document.title = "Twin is holding your place"; else document.title = "Twin"; };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, [s.phase]);

  async function plan() {
    const p = priv || !(await currentTokens()) ? rulePlan(task) : await api.plan(task).catch(() => rulePlan(task));
    send({ type: "PLAN", task, steps: p.steps, lengthMin: len });
  }

  if (s.phase === "idle") return (
    <main>
      <h1>What are you avoiding?</h1>
      <label className="muted" htmlFor="task">Type anything, even one word.</label>
      <textarea id="task" value={task} onChange={(e) => setTask(e.target.value)} placeholder="e.g. start my lab report" />
      <div className="row" role="group" aria-label="Session length">
        {LENGTHS.map((l) => <button key={l} className="ghost" aria-pressed={len === l} onClick={() => setLen(l)}>{l} min</button>)}
      </div>
      <label className="row muted"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> Private mode (plan on this device)</label>
      <button disabled={!task.trim()} onClick={plan}>Give me the first step</button>
      <p className="muted"><a href="/signin">Sign in</a> to sync, then <a href="/settings/integrations">connect calendar, Jira or GitHub</a>.</p>
    </main>
  );

  if (s.phase === "planned") return (
    <main>
      <p className="muted">Your first step</p>
      <h1 tabIndex={-1}>{s.steps[0]}</h1>
      <div className="row"><button onClick={() => send({ type: "START", at: Date.now() })}>Start</button>
        <button className="ghost" onClick={() => send({ type: "RESET" })}>Back</button></div>
    </main>
  );

  if (s.phase === "recap") return (
    <main>
      <h1>You showed up.</h1>
      <p>{Math.round(s.focusedMs / 60000)} min focused</p>
      <ul>{s.done.map((d) => <li key={d}>{d}</li>)}</ul>
      {s.steps[s.i] && <div className="card"><span className="muted">Tomorrow, start with</span><p>{s.steps[s.i]}</p></div>}
      <button onClick={() => { setTask(""); send({ type: "RESET" }); }}>New session</button>
    </main>
  );

  const left = secondsLeft(s, now);
  return (
    <main>
      <div className="clock" role="timer" aria-label={`${Math.ceil(left / 60)} minutes left`}>{fmt(left)}</div>
      {stop && shouldWarn(stop, now) && <p className="warn" role="status">{stop.summary} soon. Write where you stopped.</p>}
      <div className="card" role="status"><span className="muted">{s.phase === "paused" ? "Paused" : "Now"}</span><p style={{ fontSize: 22, margin: 0 }}>{currentStep(s) ?? "All steps done."}</p></div>
      <div className="row">
        {s.phase === "working" && currentStep(s) && <button onClick={() => send({ type: "STEP_DONE", at: Date.now() })}>Done, next step</button>}
        {left === 0 && <button onClick={() => send({ type: "EXTEND", minutes: 10 })}>Keep going 10 min</button>}
        {s.phase === "working"
          ? <button className="ghost" onClick={() => send({ type: "PAUSE", at: Date.now() })}>Hold on</button>
          : <button className="ghost" onClick={() => send({ type: "RESUME", at: Date.now() })}>Resume</button>}
        <button className="ghost" onClick={() => send({ type: "END", at: Date.now() })}>Wrap up</button>
      </div>
    </main>
  );
}
