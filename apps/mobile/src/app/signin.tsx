import { useState } from "react";
import { router } from "expo-router";
import { auth, saveTokens } from "../lib/auth";
import { useSession } from "../lib/session";
import { useTheme } from "../lib/theme";
import { Button, Desk, Field, H2, Label, Note, Row, Screen } from "../lib/ui";

export default function SignIn() {
  const t = useTheme();
  const { settings } = useSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run(f: () => Promise<void>) {
    setBusy(true); setErr(null);
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const done = async (x: Awaited<ReturnType<typeof auth.verifyCode>>) => { await saveTokens(x); router.back(); };
  const back = () => (router.canGoBack() ? router.back() : router.replace("/settings"));

  return (
    <Screen desk={<Desk pose="idle" who={settings.style} say="Signing in just keeps your progress safe. I work fine without it." />}>
      <H2>Sign in</H2>
      <Note>Signing in syncs your progress and lets you connect your calendar, Jira or GitHub.</Note>
      {auth.mode === "supabase" ? (!sent ? (
        <>
          <Label>Email</Label>
          <Field value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" accessibilityLabel="Email" />
          <Row><Button kind="go" label={busy ? "Sending…" : "Email me a code"} disabled={busy || !email.includes("@")}
            onPress={() => run(async () => { await auth.sendCode(email.trim()); setSent(true); })} /><Button label="Back" onPress={back} /></Row>
        </>
      ) : (
        <>
          <Label>We sent a 6-digit code to {email}</Label>
          <Field value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" autoComplete="one-time-code" accessibilityLabel="Code" />
          <Row><Button kind="go" label={busy ? "Checking…" : "Sign in"} disabled={busy || code.trim().length < 6}
            onPress={() => run(async () => done(await auth.verifyCode(email.trim(), code)))} /><Button label="Back" onPress={back} /></Row>
        </>
      )) : (
        <>
          <Note>Local development: no email service is set up, so this signs you in to your local Twin server.</Note>
          <Label>Your name</Label>
          <Field value={email} onChangeText={setEmail} placeholder="Your name" accessibilityLabel="Name" />
          <Row><Button kind="go" label="Dev sign-in" disabled={busy || !email.trim()} onPress={() => run(async () => done(await auth.devSignIn(email.trim())))} />
            <Button label="Back" onPress={back} /></Row>
        </>
      )}
      {err && <Note style={{ color: t.warn }}>{err}</Note>}
    </Screen>
  );
}
