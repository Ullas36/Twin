"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../lib/api";

type I = { id: string; label: string; connected: boolean };

export default function Integrations() {
  const [list, setList] = useState<I[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(() => api.integrations().then(setList).catch(() => setMsg("Sign in to connect your accounts.")), []);
  useEffect(() => {
    load();
    const c = new URLSearchParams(location.search).get("connected");
    if (c) setMsg(`Connected ${c}.`);
  }, [load]);

  async function toggle(i: I) {
    if (i.connected) { await api.disconnect(i.id); return load(); }
    location.href = (await api.startOAuth(i.id)).url;
  }

  return (
    <main>
      <h1>Connections</h1>
      <p className="muted">Read-only. Twin reads event times and ticket titles so it can warn you before meetings and plan from your tickets. It never writes anything.</p>
      {msg && <p role="status">{msg}</p>}
      {(list ?? []).map((i) => (
        <div key={i.id} className="card row" style={{ justifyContent: "space-between" }}>
          <span>{i.label}</span>
          <button className={i.connected ? "ghost" : ""} onClick={() => toggle(i)}>{i.connected ? "Disconnect" : "Connect"}</button>
        </div>
      ))}
    </main>
  );
}
