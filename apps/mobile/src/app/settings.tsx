import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { router, useFocusEffect } from "expo-router";
import { currentTokens, signOut } from "../lib/auth";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import type { CheckIn } from "../lib/settings";
import { C, S } from "../lib/theme";
import { Button, Chip } from "../lib/ui";

type Integration = { id: string; label: string; connected: boolean };

export default function Settings() {
  const { settings, setSettings } = useSession();
  const [list, setList] = useState<Integration[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const refresh = useCallback(() => {
    currentTokens().then((t) => setWho(t ? t.email ?? t.userId : null));
    api.integrations().then((l) => { setList(l); setErr(null); }).catch(() => setErr("Sign in to connect calendar, Jira or GitHub."));
  }, []);
  // Re-check when coming back from the sign-in screen.
  useFocusEffect(refresh);

  async function connect(i: Integration) {
    if (i.connected) { await api.disconnect(i.id); return refresh(); }
    const { url } = await api.startOAuth(i.id);
    await WebBrowser.openAuthSessionAsync(url, "twin://settings");
    refresh();
  }

  return (
    <ScrollView contentContainerStyle={st.wrap}>
      <View style={st.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={st.h2}>Private mode</Text>
          <Text style={st.muted}>Plan on this phone. Task text never leaves it. Calendar and tickets stay off.</Text>
        </View>
        <Switch value={settings.privateMode} onValueChange={(v) => setSettings({ privateMode: v })} accessibilityLabel="Private mode" />
      </View>

      <Text style={st.h2}>Check-ins when you leave the app</Text>
      <View style={st.row}>
        {(["off", "quiet", "notify"] as CheckIn[]).map((c) => (
          <Chip key={c} label={{ off: "Off", quiet: "Quiet", notify: "Notify" }[c]} on={settings.checkIn === c} onPress={() => setSettings({ checkIn: c })} />
        ))}
      </View>

      <Text style={st.h2}>Account</Text>
      {who
        ? <View style={st.rowBetween}><Text style={st.item}>Signed in as {who}</Text><Button kind="ghost" label="Sign out" onPress={async () => { await signOut(); refresh(); }} /></View>
        : <Button label="Sign in" onPress={() => router.push("/signin")} />}

      <Text style={st.h2}>Connections</Text>
      {settings.privateMode ? <Text style={st.muted}>Turn off Private mode to connect accounts.</Text>
        : err ? <Text style={st.muted}>{err}</Text>
        : (list ?? []).map((i) => (
          <View key={i.id} style={st.rowBetween}>
            <Text style={st.item}>{i.label}</Text>
            <Button kind={i.connected ? "ghost" : "primary"} label={i.connected ? "Disconnect" : "Connect"} onPress={() => connect(i)} />
          </View>
        ))}
      <Text style={st.muted}>Read-only access. Twin reads event times and ticket titles; it never writes to your calendar or tickets.</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: S.pad, gap: 14 },
  h2: { fontSize: 18, fontWeight: "600", color: C.ink },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  item: { fontSize: 16, color: C.ink },
  muted: { color: C.muted },
});
