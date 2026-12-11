import { Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { C, S } from "./theme";

export function Button({ label, kind = "primary", ...p }: PressableProps & { label: string; kind?: "primary" | "ghost" }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} {...p}
      style={({ pressed }) => [st.btn, kind === "ghost" && st.ghost, pressed && { opacity: 0.8 }]}>
      <Text style={[st.label, kind === "ghost" && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[st.chip, on && st.chipOn]}>
      <Text style={{ color: on ? "#fff" : C.ink }}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  btn: { backgroundColor: C.accent, paddingVertical: 14, paddingHorizontal: 18, borderRadius: S.radius, alignItems: "center", minHeight: 48 },
  ghost: { backgroundColor: "transparent", borderWidth: 1, borderColor: C.line },
  label: { color: "#fff", fontWeight: "600", fontSize: 16 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.line, minHeight: 40, justifyContent: "center" },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
});
