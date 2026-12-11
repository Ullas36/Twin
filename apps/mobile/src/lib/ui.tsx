import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type PressableProps, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { POSE_LABEL, type Pose } from "@twin/core";
import { Companion } from "./Companion";
import { F, S, useTheme } from "./theme";

/** Primary ("go") is electric blue; default is a card with a line border, like the web. */
export function Button({ label, kind = "default", ...p }: PressableProps & { label: string; kind?: "go" | "default" }) {
  const t = useTheme();
  const go = kind === "go";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} {...p}
      style={({ pressed }) => [st.btn, { backgroundColor: go ? t.blue : t.card, borderColor: go ? t.blue : pressed ? t.ink : t.line },
        p.disabled && { opacity: 0.45 }]}>
      <Text style={[st.btnText, { color: go ? t.onBlue : t.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress}
      style={[st.chip, { backgroundColor: on ? t.ink : t.card, borderColor: on ? t.ink : t.line }]}>
      <Text style={[st.chipText, { color: on ? t.bg : t.ink }]}>{label}</Text>
    </Pressable>
  );
}

export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[st.row, style]}>{children}</View>;

export function H2({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text accessibilityRole="header" style={[st.h2, { color: t.ink }]}>{children}</Text>;
}
export function Label({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={[st.lbl, { color: t.ink }]}>{children}</Text>;
}
export function Note({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const t = useTheme();
  return <Text style={[st.note, { color: t.mute }, style]}>{children}</Text>;
}
export function Field(p: TextInputProps) {
  const t = useTheme();
  return <TextInput placeholderTextColor={t.mute} {...p}
    style={[st.field, { borderColor: t.line, backgroundColor: t.bg, color: t.ink }, p.multiline && { minHeight: 96, textAlignVertical: "top" }, p.style]} />;
}

/** The soft blue step card: small label above a bold Outfit line. */
export function StepCard({ label, text }: { label: string; text: string }) {
  const t = useTheme();
  return (
    <View style={[st.step, { backgroundColor: t.soft }]} accessible accessibilityLabel={`${label}: ${text}`}>
      <Text style={[st.stepLbl, { color: t.mute }]}>{label}</Text>
      <Text style={[st.stepTxt, { color: t.ink }]}>{text}</Text>
    </View>
  );
}

/** Blue-bordered panel for check-ins, pauses and time-up, as on the web. */
export function Panel({ title, children }: { title: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[st.panel, { borderColor: t.blue, backgroundColor: t.soft }]} accessibilityRole="alert">
      <Text style={[st.lbl, { color: t.ink }]}>{title}</Text>
      {children}
    </View>
  );
}

export function Bar({ value }: { value: number }) {
  const t = useTheme();
  return <View style={[st.bar, { backgroundColor: t.line }]}><View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", backgroundColor: t.blue, borderRadius: 99 }} /></View>;
}

/** The lamp-lit desk band: speech bubble, the companion, and its live state. */
export function Desk({ pose, who, say, right, label }: { pose: Pose; who: string; say: string; right?: string; label?: string }) {
  const t = useTheme();
  return (
    <View style={st.desk} accessibilityLabel="Your Twin">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="lamp" cx="50%" cy="0%" rx="120%" ry="90%" fx="50%" fy="0%">
            <Stop offset="0" stopColor={t.lamp2} />
            <Stop offset="0.6" stopColor={t.lamp} />
            <Stop offset="1" stopColor={t.lamp} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#lamp)" />
      </Svg>
      {!!say && (
        <View style={[st.bubble, { backgroundColor: t.card }]} accessibilityLiveRegion="polite">
          <Text style={[st.who, { color: t.mute }]}>{who}</Text>
          <Text style={[st.say, { color: t.ink }]}>{say}</Text>
          <View style={[st.tail, { borderTopColor: t.card }]} />
        </View>
      )}
      <View><Companion pose={pose} ink={t.ink} height={170} /></View>
      <View style={st.status}>
        <Text style={[st.statusTxt, { color: t.status }]}>{label ?? POSE_LABEL[pose]}</Text>
        {!!right && <Text style={[st.statusTxt, { color: t.status }]}>{right}</Text>}
      </View>
    </View>
  );
}

/** Page frame: "Twin" header, then one rounded card holding the desk band and the content. */
export function Screen({ desk, children, scroll = true }: { desk: ReactNode; children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const body = (
    <>
      <View style={st.top}>
        <Text style={[st.h1, { color: t.ink }]} accessibilityRole="header">Twin</Text>
        <Text style={[st.tag, { color: t.mute }]}>Your AI body double. Tell it what you're avoiding, and it works beside you.</Text>
      </View>
      <View style={[st.app, { borderColor: t.line, backgroundColor: t.card }]}>
        {desk}
        <View style={st.side}>{children}</View>
      </View>
    </>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={["top", "left", "right"]}>
      {scroll ? <ScrollView contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled">{body}</ScrollView> : <View style={st.scroll}>{body}</View>}
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  scroll: { paddingBottom: 32 },
  top: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 2 },
  h1: { fontFamily: F.display, fontSize: 38, letterSpacing: -0.8, lineHeight: 42 },
  tag: { fontFamily: F.text, fontSize: 15, lineHeight: 22 },
  app: { marginHorizontal: 12, borderWidth: 1, borderRadius: S.card, overflow: "hidden" },
  desk: { minHeight: 300, padding: 18, justifyContent: "flex-end", overflow: "hidden" },
  bubble: { position: "absolute", top: 18, left: 18, right: 18, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14,
    shadowColor: "#000", shadowOpacity: 0.08, shadowOffset: { width: 0, height: 2 }, shadowRadius: 0, elevation: 1, zIndex: 2 },
  tail: { position: "absolute", left: "46%", bottom: -10, width: 0, height: 0, borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 10,
    borderLeftColor: "transparent", borderRightColor: "transparent" },
  who: { fontFamily: F.text, fontSize: 13, marginBottom: 2 },
  say: { fontFamily: F.text, fontSize: 16, lineHeight: 23 },
  status: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", marginTop: 6, gap: 8 },
  statusTxt: { fontFamily: F.text, fontSize: 14 },
  side: { padding: S.pad, gap: 16 },
  h2: { fontFamily: F.display, fontSize: 26, letterSpacing: -0.5, lineHeight: 30 },
  lbl: { fontFamily: F.textSemi, fontSize: 15 },
  note: { fontFamily: F.text, fontSize: 14, lineHeight: 21 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: S.radius, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  btnText: { fontFamily: F.textSemi, fontSize: 15 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1.5, justifyContent: "center" },
  chipText: { fontFamily: F.textMed, fontSize: 15 },
  field: { borderWidth: 1.5, borderRadius: S.radius, paddingVertical: 11, paddingHorizontal: 13, fontFamily: F.text, fontSize: 16 },
  step: { borderRadius: 16, padding: 18, gap: 4 },
  stepLbl: { fontFamily: F.text, fontSize: 14 },
  stepTxt: { fontFamily: F.displaySemi, fontSize: 22, lineHeight: 27 },
  panel: { borderWidth: 2, borderRadius: 16, padding: 16, gap: 10 },
  bar: { height: 10, borderRadius: 99, overflow: "hidden" },
});
