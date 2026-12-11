import { createContext, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import { initialSession, reduce, type SessionEvent, type SessionState } from "@twin/core";
import { DEFAULTS, loadSettings, saveSettings, type Settings } from "./settings";

interface Ctx { s: SessionState; send: (e: SessionEvent) => void; settings: Settings; setSettings: (p: Partial<Settings>) => void }
const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, send] = useReducer(reduce, initialSession);
  const [settings, set] = useState<Settings>(DEFAULTS);
  useEffect(() => { loadSettings().then(set); }, []);
  const value = useMemo<Ctx>(() => ({
    s, send, settings,
    setSettings: (p) => set((cur) => { const n = { ...cur, ...p }; void saveSettings(n); return n; }),
  }), [s, settings]);
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}
