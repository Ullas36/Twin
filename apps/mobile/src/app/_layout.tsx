import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SessionProvider } from "../lib/session";
import { C } from "../lib/theme";

export default function Layout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerShadowVisible: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" options={{ title: "Twin" }} />
        <Stack.Screen name="session" options={{ title: "Working", headerBackVisible: false, gestureEnabled: false }} />
        <Stack.Screen name="recap" options={{ title: "Recap", headerBackVisible: false }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
        <Stack.Screen name="signin" options={{ title: "Sign in", presentation: "modal" }} />
      </Stack>
    </SessionProvider>
  );
}
