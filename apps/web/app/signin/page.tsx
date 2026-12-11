"use client";
import { useState } from "react";
import { auth, saveTokens } from "../../lib/auth";
import type { AuthTokens } from "@twin/core";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(f: () => Promise<void>) {
    setBusy(true); setErr(null);
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const done = (t: AuthTokens) => { saveTokens(t); location.href = "/app"; };

  return (
    <main>
      <h1>Sign in</h1>
      <p className="muted">Signing in syncs your progress and lets you connect accounts. Twin works without it.</p>
      {auth.mode === "supabase" ? (!sent ? (
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await auth.sendCode(email.trim()); setSent(true); }); }} className="row">
          <label htmlFor="email" className="muted" style={{ width: "100%" }}>Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <button disabled={busy}>Email me a code</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); run(async () => done(await auth.verifyCode(email.trim(), code))); }} className="row">
          <label htmlFor="code" className="muted" style={{ width: "100%" }}>We sent a 6-digit code to {email}</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} />
          <button disabled={busy}>Sign in</button>
        </form>
      )) : (
        <form onSubmit={(e) => { e.preventDefault(); run(async () => done(await auth.devSignIn(email.trim()))); }} className="row">
          <label htmlFor="name" className="muted" style={{ width: "100%" }}>Local development: sign in to your local API with any name</label>
          <input id="name" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <button disabled={busy}>Dev sign-in</button>
        </form>
      )}
      {err && <p className="warn" role="alert">{err}</p>}
    </main>
  );
}
