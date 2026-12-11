import { useEffect, useRef } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { STYLES } from "@twin/core";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { F, useTheme } from "../lib/theme";
import { Button, Desk, H2, Note, Row, Screen, StepCard } from "../lib/ui";

export default function Recap() {
  const t = useTheme();
  const { s, send, settings } = useSession();
  const logged = useRef(false);
  const mins = Math.round(s.focusedMs / 60000);
  const style = STYLES[settings.style] ?? STYLES["Calm Librarian"]!;

  useEffect(() => {
    if (logged.current || !s.startedAt) return;
    logged.current = true;
    // Best-effort sync; Private mode sends counts only, never the task text.
    api.logSession({ task: settings.privateMode ? undefined : s.task.slice(0, 200), startedAt: s.startedAt, focusedMin: mins,
      stepsDone: s.done.length, kind: s.mock ? "mock" : s.task.startsWith("JEE") ? "jee" : "task" }).catch(() => {});
  }, []);

  const next = s.steps[s.i];
  const tomorrow = s.mock ? "Review the 3 questions you lost most marks on"
    : next ? `Open ${s.task} and ${next.charAt(0).toLowerCase()}${next.slice(1)}` : "Open your work and re-read the last thing you wrote";
  const items = s.done.length ? s.done : [s.mock ? "You sat the full mock. That's real exam practice." : "You started. That's the hard part."];

  return (
    <Screen desk={<Desk pose="happy" who={settings.style} say={style.done || "Session done."} />}>
      <H2>Here's what moved</H2>
      <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 16, padding: 16, gap: 6 }}>
        {items.map((d) => <Text key={d} style={{ fontFamily: F.text, fontSize: 16, color: t.ink }}>•  {d}</Text>)}
        <Note>{mins} {mins === 1 ? "minute" : "minutes"} focused{s.note ? `. You were about to: ${s.note}` : ""}</Note>
      </View>
      <StepCard label="Tomorrow starter" text={tomorrow} />
      <Row><Button kind="go" label="Done for now" onPress={() => { send({ type: "RESET" }); router.replace("/"); }} /></Row>
    </Screen>
  );
}
