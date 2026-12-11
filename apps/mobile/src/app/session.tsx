import { useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useKeepAwake } from "expo-keep-awake";
import { currentStep, secondsLeft, shouldWarn, type CalendarEvent } from "@twin/core";
import { api } from "../lib/api";
import { cancel, scheduleDriftNudge, scheduleTimeUp } from "../lib/notify";
import { useSession } from "../lib/session";
import { C, S } from "../lib/theme";
import { Button } from "../lib/ui";

const fmt = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? `${h}:${String(m).padStart(2, "0")}` : String(m)) + ":" + String(s).padStart(2, "0");
};

export default function Session() {
  useKeepAwake();
  const { s, send, settings } = useSession();
  const [now, setNow] = useState(Date.now());
  const [stop, setStop] = useState<CalendarEvent | null>(null);
  const timeUpId = useRef<string | null>(null), driftId = useRef<string | null>(null);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!settings.privateMode) api.nextEvent().then((r) => setStop(r.next)).catch(() => {}); }, [settings.privateMode]);

  // Background = drift on a phone. Schedule one nudge and the time-up alert; cancel both on return.
  useEffect(() => {
    const sub = AppState.addEventListener("change", async (st) => {
      if (s.phase !== "working") return;
      if (st === "background") {
        timeUpId.current = await scheduleTimeUp(secondsLeft(s, Date.now()));
        if (!s.mock && settings.checkIn !== "off") driftId.current = await scheduleDriftNudge(currentStep(s) ?? s.task);
      } else if (st === "active") {
        await cancel(timeUpId.current); await cancel(driftId.current);
        timeUpId.current = driftId.current = null;
      }
    });
    return () => sub.remove();
  }, [s, settings.checkIn]);

  const left = secondsLeft(s, now);
  const step = currentStep(s);
  const end = () => { send({ type: "END", at: Date.now() }); router.replace("/recap"); };

  return (
    <View style={st.wrap}>
      <Text style={st.clock} accessibilityLabel={`${Math.ceil(left / 60)} minutes left`}>{fmt(left)}</Text>
      {s.phase === "paused" && <Text style={st.muted}>Paused. Holding your place{s.note ? `: ${s.note}` : "."}</Text>}
      {stop && shouldWarn(stop, now) && <Text style={st.warn}>{stop.summary} soon. Write where you stopped.</Text>}
      <View style={st.card}>
        <Text style={st.muted}>{s.mock ? "Mock test: silent" : "Now"}</Text>
        <Text style={st.step}>{step ?? "All steps done. Keep going or wrap up."}</Text>
      </View>
      {left === 0 && !s.mock && <Button label="Keep going 10 min" onPress={() => send({ type: "EXTEND", minutes: 10 })} />}
      {!s.mock && s.phase === "working" && step && <Button label="Done, next step" onPress={() => send({ type: "STEP_DONE", at: Date.now() })} />}
      {!s.mock && (s.phase === "working"
        ? <Button kind="ghost" label="Hold on (pause)" onPress={() => send({ type: "PAUSE", at: Date.now() })} />
        : <Button kind="ghost" label="Resume" onPress={() => send({ type: "RESUME", at: Date.now() })} />)}
      <Button kind="ghost" label={s.mock ? "Pens down" : "Wrap up"} onPress={end} />
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, padding: S.pad, gap: 14 },
  clock: { fontSize: 56, fontVariant: ["tabular-nums"], fontWeight: "300", color: C.ink, textAlign: "center", marginVertical: 12 },
  card: { backgroundColor: C.card, borderRadius: S.radius, padding: 18, borderWidth: 1, borderColor: C.line, gap: 6 },
  step: { fontSize: 22, color: C.ink, fontWeight: "600" },
  muted: { color: C.muted },
  warn: { color: C.warn, fontWeight: "600" },
});
