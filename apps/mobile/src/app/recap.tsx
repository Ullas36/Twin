import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { C, S } from "../lib/theme";
import { Button } from "../lib/ui";

export default function Recap() {
  const { s, send, settings } = useSession();
  const logged = useRef(false);
  const mins = Math.round(s.focusedMs / 60000);

  useEffect(() => {
    if (logged.current || !s.startedAt) return;
    logged.current = true;
    // Sync is best-effort; Private mode sends counts only, never the task text.
    api.logSession({ task: settings.privateMode ? undefined : s.task.slice(0, 200), startedAt: s.startedAt, focusedMin: mins,
      stepsDone: s.done.length, kind: s.mock ? "mock" : s.task.startsWith("JEE") ? "jee" : "task" }).catch(() => {});
  }, []);

  const next = s.steps[s.i];
  return (
    <View style={st.wrap}>
      <Text style={st.h1} accessibilityRole="header">{s.mock ? "You sat the full mock." : "You showed up."}</Text>
      <Text style={st.big}>{mins} min focused</Text>
      {s.done.map((d) => <Text key={d} style={st.item}>✓ {d}</Text>)}
      {next && <View style={st.card}><Text style={st.muted}>Tomorrow, start with</Text><Text style={st.item}>{next}</Text></View>}
      <Button label="New session" onPress={() => { send({ type: "RESET" }); router.replace("/"); }} />
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, padding: S.pad, gap: 12 },
  h1: { fontSize: 26, fontWeight: "700", color: C.ink },
  big: { fontSize: 20, color: C.accent, fontWeight: "600" },
  item: { fontSize: 16, color: C.ink },
  card: { backgroundColor: C.card, borderRadius: S.radius, padding: 14, borderWidth: 1, borderColor: C.line, gap: 4 },
  muted: { color: C.muted },
});
