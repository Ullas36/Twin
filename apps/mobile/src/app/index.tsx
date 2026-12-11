import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import {
  EXAMPLES, GREETING, JEE_SYLLABUS, MOCK_TEST_MIN, STYLES, STYLE_NAMES, daysUntil, parseTicket, rulePlan, ticketSteps, type JeeSubject,
} from "@twin/core";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { F, useTheme } from "../lib/theme";
import { Button, Chip, Desk, Field, H2, Label, Note, Row, Screen, StepCard } from "../lib/ui";

type Mode = "task" | "ticket" | "jee";
const LENGTHS = [10, 15, 25, 50, 90];
const SOURCES = ["PYQs", "DPP", "NCERT", "Lecture", "Mock test"];

export default function Start() {
  const t = useTheme();
  const { s, send, settings, setSettings } = useSession();
  const [mode, setMode] = useState<Mode>("task");
  const [text, setText] = useState("");
  const [subject, setSubject] = useState<JeeSubject>("Physics");
  const [chapter, setChapter] = useState<string>(JEE_SYLLABUS.Physics[0]);
  const [source, setSource] = useState("PYQs");
  const [busy, setBusy] = useState(false);
  const [showLater, setShowLater] = useState(false);
  const mock = mode === "jee" && source === "Mock test";
  const style = STYLES[settings.style] ?? STYLES["Calm Librarian"]!;
  const days = daysUntil(settings.jeeDate, Date.now());

  async function plan() {
    setBusy(true);
    try {
      if (mode === "jee") {
        const task = mock ? "JEE full mock test" : `JEE ${subject}: ${chapter} (${source})`;
        const steps = mock ? ["Clear the desk: paper, pen, water", "Start the paper", "Attempt every question you're sure of first"] : rulePlan(task).steps;
        send({ type: "PLAN", task, steps, lengthMin: mock ? MOCK_TEST_MIN : settings.lengthMin, mock });
      } else if (mode === "ticket") {
        const tk = parseTicket(text);
        let steps = ticketSteps(tk);
        if (!settings.privateMode && tk.ref) steps = await api.ticket(tk.ref).then((r) => r.steps).catch(() => steps);
        send({ type: "PLAN", task: tk.key ? `${tk.key} ${tk.title}` : tk.title, steps, lengthMin: settings.lengthMin });
      } else {
        // Private mode never sends task text off the phone.
        const p = settings.privateMode ? rulePlan(text) : await api.plan(text).catch(() => rulePlan(text));
        send({ type: "PLAN", task: text.trim(), steps: p.steps, lengthMin: settings.lengthMin });
      }
      setShowLater(false);
    } finally { setBusy(false); }
  }

  const planned = s.phase === "planned";
  const say = planned
    ? (s.mock ? "Mock test mode. I'll stay completely silent for 3 hours. You've got this." : style.hi || "Here's your first step.")
    : GREETING;
  const ready = mode === "jee" || text.trim().length > 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen desk={<Desk pose={planned ? "happy" : "idle"} label={planned ? "Ready when you are" : undefined} who={settings.style} say={settings.style === "Silent" && planned ? "" : say} right={mode === "jee" ? `${days} days to JEE Main` : undefined} />}>
        {!planned ? (
          <>
            <H2>What are you avoiding?</H2>
            <Row>
              {(["task", "ticket", "jee"] as Mode[]).map((m) => (
                <Chip key={m} label={{ task: "A task", ticket: "Jira or GitHub ticket", jee: "JEE prep" }[m]} on={mode === m} onPress={() => setMode(m)} />
              ))}
            </Row>

            {mode === "task" && (
              <View style={{ gap: 8 }}>
                <Label>The task</Label>
                <Field value={text} onChangeText={setText} placeholder="e.g. Chapter 3 lit review" accessibilityLabel="The task" maxLength={140} returnKeyType="go" onSubmitEditing={() => ready && plan()} />
                <Row>{EXAMPLES.map((e) => <Chip key={e} label={e} on={false} onPress={() => setText(e)} />)}</Row>
              </View>
            )}
            {mode === "ticket" && (
              <View style={{ gap: 8 }}>
                <Label>Paste the ticket link, or its title and description</Label>
                <Field multiline value={text} onChangeText={setText} accessibilityLabel="Ticket"
                  placeholder={"PAY-482 Checkout fails when coupon is expired\nSteps: apply expired coupon, click pay, 500 error"} />
                <Note>{settings.privateMode ? "Read on this phone only." : "If Jira or GitHub is connected, Twin opens the ticket with your own login."}</Note>
              </View>
            )}
            {mode === "jee" && (
              <View style={{ gap: 10 }}>
                <View style={{ alignSelf: "flex-start", backgroundColor: t.soft, borderRadius: 99, paddingVertical: 4, paddingHorizontal: 12 }}>
                  <Text style={{ fontFamily: F.text, fontSize: 14, color: t.ink }}>{days} days to JEE Main</Text>
                </View>
                <Label>Subject</Label>
                <Row>{(Object.keys(JEE_SYLLABUS) as JeeSubject[]).map((x) => (
                  <Chip key={x} label={x} on={subject === x} onPress={() => { setSubject(x); setChapter(JEE_SYLLABUS[x][0]); }} />))}</Row>
                <Label>Chapter</Label>
                <Row>{JEE_SYLLABUS[subject].map((c) => <Chip key={c} label={c} on={chapter === c} onPress={() => setChapter(c)} />)}</Row>
                <Label>Source</Label>
                <Row>{SOURCES.map((x) => <Chip key={x} label={x} on={source === x} onPress={() => setSource(x)} />)}</Row>
              </View>
            )}

            <View style={{ gap: 8 }}>
              <Label>Your Twin's style</Label>
              <Row>{STYLE_NAMES.map((n) => <Chip key={n} label={n} on={settings.style === n} onPress={() => setSettings({ style: n })} />)}</Row>
            </View>
            {!mock && (
              <View style={{ gap: 8 }}>
                <Label>How much time do you have?</Label>
                <Row>{LENGTHS.map((l) => <Chip key={l} label={`${l} min`} on={settings.lengthMin === l} onPress={() => setSettings({ lengthMin: l })} />)}</Row>
              </View>
            )}
            <Row>
              <Button kind="go" label={busy ? "Planning…" : "Give me the first step"} disabled={!ready || busy} onPress={plan} />
              <Button label="Settings" onPress={() => router.push("/settings")} />
            </Row>
            <Note>{settings.privateMode ? "Private mode: steps are planned on this phone. Nothing is sent anywhere." : "Steps are planned with AI. Turn on Private mode in Settings to keep everything on the phone."}</Note>
          </>
        ) : (
          <>
            <H2>Your first step</H2>
            <StepCard label={s.task} text={s.steps[0] ?? ""} />
            <Row>
              <Button kind="go" label="Start together" onPress={() => { send({ type: "START", at: Date.now() }); router.replace("/session"); }} />
              <Button label="Change task" onPress={() => send({ type: "RESET" })} />
            </Row>
            {s.steps.length > 1 && (
              <Pressable onPress={() => setShowLater(!showLater)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center" }}>
                <Note>{showLater ? "Hide next steps" : "Next steps (hidden so they don't overwhelm)"}</Note>
              </Pressable>
            )}
            {showLater && s.steps.slice(1).map((x, i) => <Note key={x} style={{ color: t.mute }}>{i + 2}. {x}</Note>)}
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
