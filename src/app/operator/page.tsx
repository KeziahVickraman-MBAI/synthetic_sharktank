"use client";
// HIDDEN operator dashboard (not linked from participant screens).
// Settings toggle (Source = Operator | AI for new sessions) and all sessions, live.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { currentStep, stepsFor } from "@/lib/flow";
import { CONDITIONS, type Session, type Source } from "@/lib/schemas";
import StatusBar from "@/components/StatusBar";

interface SettingsInfo {
  default_source: Source;
  backend: "files" | "redis";
  ephemeral: boolean;
  mock: boolean;
  model: string;
}

export default function OperatorHome() {
  const [settings, setSettings] = useState<SettingsInfo | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);

  const load = useCallback(() => {
    api<Session[]>("/api/session").then(setSessions).catch(() => {});
  }, []);
  useEffect(() => {
    api<SettingsInfo>("/api/settings").then(setSettings);
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  async function setDefault(source: Source) {
    await api("/api/settings", "POST", { default_source: source });
    setSettings((s) => (s ? { ...s, default_source: source } : s));
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="kicker">Operator · hidden view</div>
        <h1 className="display text-5xl mt-1">Behind the curtain</h1>
        <p className="text-sm text-muted mt-1">
          Participants never see this page. Open a session&apos;s operator view here, or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> on
          the participant&apos;s screen. <Link className="underline hover:text-gold" href="/log">AI run log</Link>
        </p>
      </div>

      {settings && (
        <div className="card space-y-3">
          <div className="kicker">Settings</div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Source for new sessions:</span>
            {(["operator", "ai"] as const).map((s) => (
              <button key={s} className={`btn ${settings.default_source === s ? "btn-selected" : ""}`} onClick={() => setDefault(s)}>
                {s === "operator" ? "Operator (Wizard of Oz)" : "AI"}
              </button>
            ))}
          </div>
          <ul className="text-xs text-muted space-y-1">
            <li>
              AI: {settings.mock ? <b className="text-gold">demo mode (no API key): AI source returns scripted sample outputs</b> : <>live, model <code>{settings.model}</code></>}
            </li>
            <li>
              Storage: <code>{settings.backend}</code>
              {settings.ephemeral && (
                <b className="text-far">
                  {" "}
                  · temporary /tmp on Vercel: operator and participant may not see the same session. Add Upstash Redis (see README) before testing.
                </b>
              )}
            </li>
          </ul>
        </div>
      )}

      <div className="card p-0! overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="p-3">Session</th>
              <th className="p-3">Condition</th>
              <th className="p-3">Source</th>
              <th className="p-3">Step</th>
              <th className="p-3">Waiting for operator</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} className={`border-t border-line ${s.pending && s.source === "operator" ? "bg-gold/10" : ""}`}>
                <td className="p-3">
                  <code>{s.id}</code>
                  <div className="text-xs text-muted">{new Date(s.created_at).toLocaleString()}</div>
                </td>
                <td className="p-3">{CONDITIONS.find((c) => c.id === s.condition)?.label}</td>
                <td className="p-3">{s.source}</td>
                <td className="p-3">{stepsFor(s).find((x) => x.id === currentStep(s))?.label}</td>
                <td className="p-3">{s.pending ? <b className="text-gold animate-pulse">● {s.pending.slot}</b> : "–"}</td>
                <td className="p-3 whitespace-nowrap">
                  <Link className="btn" href={`/operator/${s.id}`}>
                    Operate
                  </Link>{" "}
                  <a className="btn" href={`/api/export?id=${s.id}&format=json`}>
                    JSON
                  </a>
                </td>
              </tr>
            ))}
            {sessions.length === 0 && (
              <tr>
                <td className="p-3 text-muted" colSpan={6}>
                  No sessions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <StatusBar />
    </div>
  );
}
