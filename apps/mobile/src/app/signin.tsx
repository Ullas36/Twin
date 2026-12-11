import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { auth, saveTokens } from "../lib/auth";
import { C, S } from "../lib/theme";
import { Button } from "../lib/ui";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run(f: () => Promise<void>) {
    setBusy(true); setErr(null);
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const done = async (t: Awaited<ReturnType<typeof auth.verifyCode>>) => { await saveTokens(t); router.back(); };

  return (
    <View style={st.wrap}>
      <Text style={st.h1} accessibilityRole="header">Sign in</Text>
      <Text style={st.muted}>Signing in syncs your progress and lets you connect your calendar, Jira or GitHub. Twin works without it.</Text>
      {auth.mode === "supabase" ? (
        !sent ? (
          <>
            <TextInput style={st.input} value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none"
              keyboardType="email-address" autoComplete="email" accessibilityLabel="Email" placeholderTextColor={C.muted} />
            <Button label={busy ? "Sending…" : "Email me a code"} disabled={busy || !email.includes("@")}
              onPress={() => run(async () => { await auth.sendCode(email.trim()); setSent(true); })} />
          </>
        ) : (
          <>
            <Text style={st.muted}>We sent a 6-digit code to {email}.</Text>
            <TextInput style={st.input} value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad"
              autoComplete="one-time-code" accessibilityLabel="Code" placeholderTextColor={C.muted} />
            <Button label={busy ? "Checking…" : "Sign in"} disabled={busy || code.trim().length < 6}
              onPress={() => run(async () => done(await auth.verifyCode(email.trim(), code)))} />
          </>
        )
      ) : (
        <>
          <Text style={st.muted}>Local development: no email service is set up, so this signs you in to your local API.</Text>
          <TextInput style={st.input} value={email} onChangeText={setEmail} placeholder="Your name" accessibilityLabel="Name" placeholderTextColor={C.muted} />
          <Button label="Dev sign-in" disabled={busy || !email.trim()} onPress={() => run(async () => done(await auth.devSignIn(email.trim())))} />
        </>
      )}
      {err && <Text style={st.err} accessibilityRole="alert">{err}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, padding: S.pad, gap: 14 },
  h1: { fontSize: 26, fontWeight: "700", color: C.ink },
  muted: { color: C.muted },
  input: { backgroundColor: C.card, borderRadius: S.radius, borderWidth: 1, borderColor: C.line, padding: 14, fontSize: 17, color: C.ink },
  err: { color: C.warn },
});
