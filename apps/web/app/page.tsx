import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1>Start the thing you&apos;ve been avoiding.</h1>
      <p className="muted">Twin turns any task into one tiny first step, then works quietly beside you. It checks in, holds your place when life interrupts, and leaves you a note for tomorrow.</p>
      <div className="row">
        <Link className="btn" href="/app">Start a session</Link>
        <a className="btn" style={{ background: "transparent", color: "var(--ink)", borderColor: "var(--line)" }} href="/prototype.html">See the full prototype</a>
      </div>
      <div className="card">
        <strong>Private by design.</strong>
        <p className="muted">Private mode plans on your device. Window titles never leave your computer. Universities only see group totals, never you.</p>
      </div>
    </main>
  );
}
