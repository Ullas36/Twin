import { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Outfit_600SemiBold } from "@expo-google-fonts/outfit/600SemiBold";
import { Outfit_700Bold } from "@expo-google-fonts/outfit/700Bold";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { SessionProvider } from "../lib/session";
import { useTheme } from "../lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Layout() {
  const t = useTheme();
  const [loaded, error] = useFonts({ Outfit_600SemiBold, Outfit_700Bold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync().catch(() => {}); }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <SessionProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: "fade" }}>
        <Stack.Screen name="session" options={{ gestureEnabled: false }} />
        <Stack.Screen name="signin" options={{ presentation: "modal" }} />
      </Stack>
    </SessionProvider>
  );
}
