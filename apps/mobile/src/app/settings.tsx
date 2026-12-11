import { useCallback, useState } from "react";
import { Switch, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { router, useFocusEffect } from "expo-router";
import { api } from "../lib/api";
import { currentTokens, signOut } from "../lib/auth";
import { useSession } from "../lib/session";
import type { CheckIn } from "../lib/settings";
import { F, useTheme } from "../lib/theme";
import { Button, Chip, Desk, H2, Label, Note, Row, Screen } from "../lib/ui";

type Integration = { id: string; label: string; connected: boolean };

export default function Settings() {
  const t = useTheme();
  const { settings, setSettings } = useSession();
  const [list, setList] = useState<Integration[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const refresh = useCallback(() => {
    currentTokens().then((x) => setWho(x ? x.email ?? x.userId : null));
    api.integrations().then((l) => { setList(l); setErr(null); }).catch(() => setErr("Sign in to connect calendar, Jira or GitHub."));
  }, []);
  useFocusEffect(refresh);

  async function connect(i: Integration) {
    if (i.connected) { await api.disconnect(i.id); return refresh(); }
    const { url } = await api.startOAuth(i.id);
    await WebBrowser.openAuthSessionAsync(url, "twin://settings");
    refresh();
  }

  const Section = ({ children }: { children: React.ReactNode }) => <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: t.line, paddingTop: 14 }}>{children}</View>;

  return (
    <Screen desk={<Desk pose="idle" who={settings.style} say="Set me up the way you like. I'll remember." />}>
      <Row style={{ justifyContent: "space-between" }}><H2>Settings</H2><Button label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} /></Row>

      <Section>
        <Label>Privacy</Label>
        <Row style={{ flexWrap: "nowrap", gap: 12 }}>
          <Text style={{ flex: 1, fontFamily: F.text, fontSize: 15, color: t.ink }}>Private mode: plan steps on this phone only, nothing is sent to any AI</Text>
          <Switch value={settings.privateMode} onValueChange={(v) => setSettings({ privateMode: v })} accessibilityLabel="Private mode"
            trackColor={{ true: t.blue, false: t.line }} thumbColor="#fff" />
        </Row>
      </Section>

      <Section>
        <Label>Check-ins when you leave the app</Label>
        <Row>{(["off", "quiet", "notify"] as CheckIn[]).map((c) => (
          <Chip key={c} label={{ off: "Off", quiet: "Quiet pulse", notify: "Notify" }[c]} on={settings.checkIn === c} onPress={() => setSettings({ checkIn: c })} />))}</Row>
        <Note>Quiet pulse is the default. Phones don't let apps see other apps, so Twin only notices when you leave it.</Note>
      </Section>

      <Section>
        <Label>Account</Label>
        {who
          ? <Row style={{ justifyContent: "space-between" }}><Note>Signed in as {who}</Note><Button label="Sign out" onPress={async () => { await signOut(); refresh(); }} /></Row>
          : <Row><Button kind="go" label="Sign in" onPress={() => router.push("/signin")} /></Row>}
      </Section>

      <Section>
        <Label>Connections</Label>
        {settings.privateMode ? <Note>Turn off Private mode to connect your calendar, Jira or GitHub.</Note>
          : err ? <Note>{err}</Note>
          : (list ?? []).map((i) => (
            <Row key={i.id} style={{ justifyContent: "space-between" }}>
              <Text style={{ fontFamily: F.textMed, fontSize: 16, color: t.ink }}>{i.label}</Text>
              <Button kind={i.connected ? "default" : "go"} label={i.connected ? "Disconnect" : "Connect"} onPress={() => connect(i)} />
            </Row>))}
        <Note>Read-only. Twin reads event times and ticket titles so it can warn you before meetings. It never writes anything.</Note>
      </Section>
    </Screen>
  );
}
