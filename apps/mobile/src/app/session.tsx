import { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import { router } from "expo-router";
import { useKeepAwake } from "expo-keep-awake";
import { STYLES, currentStep, secondsLeft, shouldWarn, type CalendarEvent, type Pose } from "@twin/core";
import { api } from "../lib/api";
import { cancel, scheduleDriftNudge, scheduleTimeUp } from "../lib/notify";
import { useSession } from "../lib/session";
import { F, useTheme } from "../lib/theme";
import { Bar, Button, Desk, Field, Note, Panel, Row, Screen, StepCard } from "../lib/ui";

const fmt = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? `${h}:${String(m).padStart(2, "0")}` : String(m)) + ":" + String(s).padStart(2, "0");
};

type Sheet = null | "hold" | "stuck" | "back";

export default function Session() {
  useKeepAwake();
  const t = useTheme();
  const { s, send, settings } = useSession();
  const style = STYLES[settings.style] ?? STYLES["Calm Librarian"]!;
  const [now, setNow] = useState(Date.now());
  const [stop, setStop] = useState<CalendarEvent | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [note, setNote] = useState("");
  const [say, setSay] = useState(s.mock ? "" : style.hi);
  const timeUpId = useRef<string | null>(null), driftId = useRef<string | null>(null), leftAt = useRef(0);

  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  useEffect(() => { if (!settings.privateMode) api.nextEvent().then((r) => setStop(r.next)).catch(() => {}); }, [settings.privateMode]);

  // On a phone, drift = leaving Twin mid-session. One gentle nudge; cancelled on return.
  useEffect(() => {
    const sub = AppState.addEventListener("change", async (a) => {
      if (s.phase !== "working") return;
      if (a === "background") {
        leftAt.current = Date.now();
        timeUpId.current = await scheduleTimeUp(secondsLeft(s, Date.now()));
        if (!s.mock && settings.checkIn !== "off") driftId.current = await scheduleDriftNudge(currentStep(s) ?? s.task);
      } else if (a === "active") {
        await cancel(timeUpId.current); await cancel(driftId.current);
        timeUpId.current = driftId.current = null;
        if (!s.mock && leftAt.current && Date.now() - leftAt.current > 60_000) { setSheet("back"); setSay(style.nudge(currentStep(s) ?? s.task)); }
        leftAt.current = 0;
      }
    });
    return () => sub.remove();
  }, [s, settings.checkIn, style]);

  const left = secondsLeft(s, now);
  const total = s.lengthMin * 60;
  const step = currentStep(s);
  const timeUp = left === 0 && s.phase === "working";
  const warn = stop && shouldWarn(stop, now);

  const pose: Pose = s.phase === "paused" ? "paused" : s.phase === "break" ? "break" : sheet === "back" ? "nudge" : timeUp ? "happy" : "work";
  const end = () => { send({ type: "END", at: Date.now() }); router.replace("/recap"); };
  const done = () => { send({ type: "STEP_DONE", at: Date.now() }); setSay(style.done); };

  return (
    <Screen desk={<Desk pose={pose} who={settings.style} say={s.mock ? "" : say} right={s.mock ? "Silent" : settings.checkIn === "off" ? "Check-ins off" : "Quiet check-ins"} />}>
      <Text style={{ fontFamily: F.textSemi, fontSize: 15, color: t.mute }} accessibilityRole="header">{s.mock ? "Mock test" : "Working together"}</Text>
      {s.phase !== "break" && (
        <>
          <Text style={{ fontFamily: F.display, fontSize: 56, letterSpacing: -1.5, color: t.ink, fontVariant: ["tabular-nums"] }}
            accessibilityLabel={`${Math.ceil(left / 60)} minutes left`}>{fmt(left)}</Text>
          <Bar value={total ? 1 - left / total : 0} />
          <StepCard label={s.mock ? "Mock test: silent, no check-ins" : "Now"} text={step ?? "All steps done. Keep going or wrap up."} />
        </>
      )}

      {warn && <Panel title={`${stop!.summary} in a few minutes.`}><Note>Finish the sentence you're on, then leave yourself a note for next time.</Note>
        <Row><Button kind="go" label="Write my re-entry note" onPress={() => setSheet("hold")} /></Row></Panel>}

      {sheet === "back" && <Panel title={style.nudge(step ?? s.task)}>
        <Row><Button kind="go" label="Back to it" onPress={() => { setSheet(null); setSay(style.hi); }} />
          <Button label="I need a break" onPress={() => { setSheet(null); send({ type: "BREAK", at: Date.now() }); }} /></Row></Panel>}

      {sheet === "stuck" && <Panel title="Let's make it smaller.">
        <Note>Do only the first two minutes of it. Open it, look, and write one rough line. That counts.</Note>
        <Row><Button kind="go" label="Okay, two minutes" onPress={() => setSheet(null)} /><Button label="Skip this step" onPress={() => { done(); setSheet(null); }} /></Row></Panel>}

      {sheet === "hold" && <Panel title="Saving your place. I was about to… (optional)">
        <Field value={note} onChangeText={setNote} placeholder="e.g. add the pricing number to bullet 2" maxLength={120} accessibilityLabel="I was about to" />
        <Row><Button kind="go" label="Pause" onPress={() => { send({ type: "PAUSE", at: Date.now(), note: note.trim() || undefined }); setSheet(null); setSay("Take your time. I'll hold your place."); }} />
          <Button label="Never mind" onPress={() => setSheet(null)} /></Row></Panel>}

      {s.phase === "paused" && <Panel title="Paused. Take your time.">
        {!!s.note && <Note>You were about to: {s.note}</Note>}
        <Row><Button kind="go" label="I'm back" onPress={() => { send({ type: "RESUME", at: Date.now() }); setSay(style.hi); }} /></Row></Panel>}

      {s.phase === "break" && <Panel title="Break time. No guilt.">
        <Note>Stretch, water, a video, whatever. When you're back, Twin hands you an easy way in.</Note>
        <Row><Button kind="go" label="I'm back" onPress={() => { send({ type: "RESUME", at: Date.now() }); setSay(style.nudge(step ?? s.task)); }} /></Row></Panel>}

      {timeUp && <Panel title={s.mock ? "Time's up. Pens down." : "Time's up. Keep going or wrap up?"}>
        <Row>{!s.mock && <><Button kind="go" label="+10 min" onPress={() => send({ type: "EXTEND", minutes: 10 })} />
          <Button label="+25 min" onPress={() => send({ type: "EXTEND", minutes: 25 })} /></>}
          <Button label={s.mock ? "See how it went" : "Wrap up"} onPress={end} /></Row></Panel>}

      {s.phase === "working" && !sheet && !timeUp && (
        <Row>
          {!s.mock && step && <Button kind="go" label="Done, next step" onPress={done} />}
          {!s.mock && <Button label="I'm stuck" onPress={() => setSheet("stuck")} />}
          {!s.mock && <Button label="Hold on, interruption" onPress={() => setSheet("hold")} />}
          {!s.mock && <Button label="Break" onPress={() => send({ type: "BREAK", at: Date.now() })} />}
          <Button label={s.mock ? "Pens down" : "End"} onPress={end} />
        </Row>
      )}
      {!s.mock && <Note>Leave the app and Twin sends one quiet nudge, then holds your place.</Note>}
    </Screen>
  );
}
