import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Link, router } from "expo-router";
import { JEE_SYLLABUS, MOCK_TEST_MIN, daysUntil, parseTicket, rulePlan, ticketSteps, type JeeSubject } from "@twin/core";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { C, S } from "../lib/theme";
import { Button, Chip } from "../lib/ui";

type Mode = "task" | "ticket" | "jee";
const LENGTHS = [10, 15, 25, 50];

export default function Start() {
  const { s, send, settings, setSettings } = useSession();
  const [mode, setMode] = useState<Mode>("task");
  const [text, setText] = useState("");
  const [subject, setSubject] = useState<JeeSubject>("Physics");
  const [chapter, setChapter] = useState<string>(JEE_SYLLABUS.Physics[0]);
  const [mock, setMock] = useState(false);
  const [busy, setBusy] = useState(false);

  async function plan() {
    setBusy(true);
    try {
      if (mode === "jee") {
        const task = mock ? "JEE full mock test" : `JEE ${subject}: ${chapter}`;
        const steps = mock ? ["Clear the desk: paper, pen, water", "Start the paper", "Attempt every question you are sure of first"] : rulePlan(task).steps;
        send({ type: "PLAN", task, steps, lengthMin: mock ? MOCK_TEST_MIN : settings.lengthMin, mock });
      } else if (mode === "ticket") {
        const t = parseTicket(text);
        let steps = ticketSteps(t);
        if (!settings.privateMode && t.ref) steps = await api.ticket(t.ref).then((r) => r.steps).catch(() => steps);
        send({ type: "PLAN", task: t.key ? `${t.key} ${t.title}` : t.title, steps, lengthMin: settings.lengthMin });
      } else {
        // Private mode never sends task text off the phone.
        const p = settings.privateMode ? rulePlan(text) : await api.plan(text).catch(() => rulePlan(text));
        send({ type: "PLAN", task: text.trim(), steps: p.steps, lengthMin: settings.lengthMin });
      }
    } finally { setBusy(false); }
  }

  const ready = mode === "jee" || text.trim().length > 0;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
        {s.phase !== "planned" ? (
          <>
            <Text style={st.h1} accessibilityRole="header">What are you avoiding?</Text>
            <View style={st.row}>
              {(["task", "ticket", "jee"] as Mode[]).map((m) => (
                <Chip key={m} label={{ task: "A task", ticket: "Ticket", jee: "JEE prep" }[m]} on={mode === m} onPress={() => setMode(m)} />
              ))}
            </View>
            {mode !== "jee" ? (
              <TextInput style={st.input} value={text} onChangeText={setText} multiline accessibilityLabel="Task"
                placeholder={mode === "ticket" ? "Paste a Jira key or GitHub issue link" : "e.g. start my lab report"} placeholderTextColor={C.muted} />
            ) : (
              <View style={st.card}>
                <Text style={st.muted}>{daysUntil(settings.jeeDate, Date.now())} days to JEE Main</Text>
                <View style={st.row}>
                  {(Object.keys(JEE_SYLLABUS) as JeeSubject[]).map((x) => (
                    <Chip key={x} label={x} on={subject === x} onPress={() => { setSubject(x); setChapter(JEE_SYLLABUS[x][0]); }} />
                  ))}
                </View>
                <View style={st.row}>
                  {JEE_SYLLABUS[subject].slice(0, 8).map((c) => <Chip key={c} label={c} on={chapter === c} onPress={() => setChapter(c)} />)}
                </View>
                <Chip label="Full mock test (3 h, silent)" on={mock} onPress={() => setMock(!mock)} />
              </View>
            )}
            {!(mode === "jee" && mock) && (
              <View style={st.row}>
                {LENGTHS.map((l) => <Chip key={l} label={`${l} min`} on={settings.lengthMin === l} onPress={() => setSettings({ lengthMin: l })} />)}
              </View>
            )}
            <Button label={busy ? "Planning…" : "Give me the first step"} disabled={!ready || busy} onPress={plan} />
            <Text style={st.muted}>{settings.privateMode ? "Private mode: planned on this phone." : "Planned with AI. Turn on Private mode in Settings to keep it on the phone."}</Text>
            <Link href="/settings" style={st.link}>Settings and connections</Link>
          </>
        ) : (
          <>
            <Text style={st.muted}>Your first step</Text>
            <Text style={st.h1} accessibilityRole="header">{s.steps[0]}</Text>
            <Text style={st.muted}>{s.task}</Text>
            <Button label="Start" onPress={() => { send({ type: "START", at: Date.now() }); router.replace("/session"); }} />
            <Button kind="ghost" label="Back" onPress={() => send({ type: "RESET" })} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: S.pad, gap: 14 },
  h1: { fontSize: 26, fontWeight: "700", color: C.ink },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: { minHeight: 90, backgroundColor: C.card, borderRadius: S.radius, borderWidth: 1, borderColor: C.line, padding: 14, fontSize: 17, color: C.ink, textAlignVertical: "top" },
  card: { backgroundColor: C.card, borderRadius: S.radius, padding: 14, gap: 10, borderWidth: 1, borderColor: C.line },
  muted: { color: C.muted, fontSize: 14 },
  link: { color: C.accent, fontSize: 15, paddingVertical: 8 },
});
