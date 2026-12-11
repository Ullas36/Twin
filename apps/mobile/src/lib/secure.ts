import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * Keychain / Keystore on phones. expo-secure-store has no web implementation, so the
 * web build keeps tokens in sessionStorage (cleared when the tab closes).
 */
const web = Platform.OS === "web";
export const secure = {
  get: (k: string) => (web ? Promise.resolve(globalThis.sessionStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (web ? Promise.resolve(globalThis.sessionStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (web ? Promise.resolve(globalThis.sessionStorage?.removeItem(k)) : SecureStore.deleteItemAsync(k)),
};
