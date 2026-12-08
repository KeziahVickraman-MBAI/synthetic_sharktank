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
        <div className="label">Operator · hidden view</div>
        <h1 className="heading text-[2rem] sm:text-[40px] mt-1">Behind the curtain</h1>
        <p className="text-sm text-slate mt-1">
          Participants never see this page. Open a session&apos;s operator view here, or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> on
          the participant&apos;s screen. <Link className="underline hover:text-action" href="/log">AI run log</Link>
        </p>
      </div>

      <nav aria-label="Research tools" className="flex flex-wrap gap-5">
        <Link className="link" href="/score">Score external ideas / test conditions</Link>
        <Link className="link" href="/history">Process history</Link>
        <Link className="link" href="/?style=mentor">Preview mentor style</Link>
        <Link className="link" href="/?style=tv">Preview TV style</Link>
      </nav>
      {settings && (
        <div className="card space-y-3">
          <div className="label">Settings</div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Source for new sessions:</span>
            {(["operator", "ai"] as const).map((s) => (
              <button key={s} className={`btn ${settings.default_source === s ? "btn-selected" : ""}`} onClick={() => setDefault(s)}>
                {s === "operator" ? "Operator (Wizard of Oz)" : "AI"}
              </button>
            ))}
          </div>
          <ul className="text-xs text-slate space-y-1">
            <li>
              AI: {settings.mock ? <b className="text-action">demo mode (no API key): AI source returns scripted sample outputs</b> : <>live, model <code>{settings.model}</code></>}
            </li>
            <li>
              Storage: <code>{settings.backend}</code>
              {settings.ephemeral && (
                <b className="text-weak">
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
          <thead className="bg-paper text-left text-xs   text-slate">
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
              <tr key={s.id} className={`border-t border-rule ${s.pending && s.source === "operator" ? "bg-action-soft" : ""}`}>
                <td className="p-3">
                  <code>{s.id}</code>
                  <div className="text-xs text-slate">{new Date(s.created_at).toLocaleString()}</div>
                </td>
                <td className="p-3">{CONDITIONS.find((c) => c.id === s.condition)?.label}</td>
                <td className="p-3">{s.source}</td>
                <td className="p-3">{stepsFor(s).find((x) => x.id === currentStep(s))?.label}</td>
                <td className="p-3">{s.pending ? <b className="text-weak">Waiting: {s.pending.slot}</b> : "–"}</td>
                <td className="p-3 whitespace-nowrap">
                  <Link className="btn" href={`/operator/${s.id}`}>
                    Operate
                  </Link>{" "}
                  <a className="btn" href={`/api/export?id=${s.id}&format=json`}>
                    JSON
                  </a>{" "}
                  <a className="btn" href={`/api/export?id=${s.id}&format=csv`}>Scores CSV</a>
                </td>
              </tr>
            ))}
            {sessions.length === 0 && (
              <tr>
                <td className="p-3 text-slate" colSpan={6}>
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
