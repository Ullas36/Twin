import AsyncStorage from "@react-native-async-storage/async-storage";

export type CheckIn = "off" | "quiet" | "notify";
export interface Settings { privateMode: boolean; checkIn: CheckIn; lengthMin: number; jeeDate: string; style: string }
export const DEFAULTS: Settings = { privateMode: true, checkIn: "quiet", lengthMin: 25, jeeDate: "2027-01-20", style: "Calm Librarian" };
const KEY = "twin.settings.v1";

export async function loadSettings(): Promise<Settings> {
  try { return { ...DEFAULTS, ...JSON.parse((await AsyncStorage.getItem(KEY)) ?? "{}") }; } catch { return DEFAULTS; }
}
export const saveSettings = (s: Settings) => AsyncStorage.setItem(KEY, JSON.stringify(s));
