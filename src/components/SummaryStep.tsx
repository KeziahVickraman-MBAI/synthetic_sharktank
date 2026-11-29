"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";

export default function SummaryStep({ session, onUpdate }: { session: Session; onUpdate: (s: Session) => void }) {
  const [text, setText] = useState(session.intake.summary);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(fn: () => Promise<Session>) {
    setBusy(true);
    setError("");
    try {
      const s = await fn();
      setText(s.intake.summary);
      onUpdate(s);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const regenerate = () => run(() => api<Session>("/api/intake/summary", "POST", { id: session.id }));
  const confirm = () =>
    run(() => api<Session>("/api/session", "PATCH", { id: session.id, action: "set_summary", summary: text, confirm: true }));

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <div className="kicker">Your brief</div>
        <h2 className="display text-5xl mt-1">Did we get you right?</h2>
        <p className="text-sm text-muted mt-2">
          This summary is the only thing the idea generator sees. Fix anything wrong or missing, then lock it in.
        </p>
      </div>
      {!session.intake.summary && !busy ? (
        <button className="btn-primary" onClick={regenerate}>
          Write summary
        </button>
      ) : (
        <textarea className="input font-mono leading-relaxed" rows={16} value={text} onChange={(e) => setText(e.target.value)} />
      )}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy || !text.trim()} onClick={confirm}>
          Lock it in →
        </button>
        <button className="btn" disabled={busy} onClick={regenerate}>
          Regenerate
        </button>
      </div>
      {busy && <p className="text-sm text-gold animate-pulse">Working…</p>}
      {error && <p className="text-sm text-far">{error}</p>}
    </div>
  );
}
