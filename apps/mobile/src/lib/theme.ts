import { useColorScheme } from "react-native";

/**
 * Same tokens as the web prototype:
 * lamp-yellow field, ink, one electric blue accent; at night the lamp glows in a dark room.
 */
export const LIGHT = {
  bg: "#ffffff", ink: "#16161a", mute: "#4a4a55", lamp: "#ffd84d", lamp2: "#ffe58a", card: "#ffffff",
  line: "#dcdbd3", blue: "#2f5bff", soft: "#f1f3ff", status: "#3d3510", onBlue: "#ffffff", warn: "#b4532a",
};
export const DARK: typeof LIGHT = {
  bg: "#121318", ink: "#f1f0ec", mute: "#bdbcc6", lamp: "#3b3212", lamp2: "#4a3f17", card: "#1b1c22",
  line: "#33343d", blue: "#8aa2ff", soft: "#20243a", status: "#e9dfb5", onBlue: "#121318", warn: "#ff9b73",
};
export type Palette = typeof LIGHT;

export const useTheme = (): Palette => (useColorScheme() === "dark" ? DARK : LIGHT);

export const F = {
  display: "Outfit_700Bold", displaySemi: "Outfit_600SemiBold",
  text: "Inter_400Regular", textMed: "Inter_500Medium", textSemi: "Inter_600SemiBold",
};

export const S = { pad: 18, radius: 12, card: 22 };

// Back-compat for older imports.
export const C = { bg: LIGHT.bg, card: LIGHT.card, ink: LIGHT.ink, muted: LIGHT.mute, accent: LIGHT.blue, line: LIGHT.line, warn: LIGHT.warn };
