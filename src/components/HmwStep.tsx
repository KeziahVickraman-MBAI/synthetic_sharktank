"use client";
// M1 "How might we" framing (Define). Pick a drafted problem statement, edit it,
// or write your own. Idea generation then targets the chosen statement.
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";

export default function HmwStep({ session, onUpdate }: { session: Session; onUpdate: (s: Session) => void }) {
  const d = session.define;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // from: draft index, or null when the user writes their own
  const [from, setFrom] = useState<number | null>(d?.confirmed ? d.chosen_from : null);
  const [text, setText] = useState(d?.chosen ?? "");
  const started = useRef(false);

  async function run(fn: () => Promise<Session>) {
    setBusy(true);
    setError("");
    try {
      onUpdate(await fn());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const draft = () =>
    run(async () => {
      const s = await api<Session>("/api/define/hmw", "POST", { id: session.id });
      setFrom(null);
      setText("");
      return s;
    });

  useEffect(() => {
    if (!d && !started.current) {
      started.current = true;
      draft();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (i: number) => {
    setFrom(i);
    setText(d!.drafts[i].text);
  };
  const writeOwn = () => {
    setFrom(null);
    setText("How might we help ");
  };
  const edited = from !== null && d && text.trim() !== d.drafts[from].text.trim();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="kicker">Problem framing</div>
        <h2 className="display text-5xl mt-1">Pick your battle</h2>
        <p className="text-sm text-muted mt-2">
          Before any ideas, agree on <em>which problem</em> we are solving. Choose a statement, sharpen it, or write your own.
          Every idea in the next phase must answer it.
        </p>
      </div>

      {!d ? (
        busy ? (
          <p className="text-sm text-gold animate-pulse">Framing the problem…</p>
        ) : (
          <button className="btn-primary" onClick={draft}>
            Draft problem statements
          </button>
        )
      ) : (
        <>
          <div className="space-y-3">
            {d.drafts.map((st, i) => (
              <button
                key={i}
                onClick={() => pick(i)}
                className={`card block w-full text-left transition hover:border-gold/60 ${
                  from === i ? "border-gold! shadow-[0_0_30px_-12px_rgb(232_181_74/0.6)]" : ""
                }`}
              >
                <div className="flex gap-4">
                  <span className={`display text-4xl ${from === i ? "text-gold" : "text-muted"}`}>{i + 1}</span>
                  <div>
                    <p className="text-lg leading-snug">{st.text}</p>
                    <p className="text-xs text-muted mt-1">{st.rationale}</p>
                  </div>
                </div>
              </button>
            ))}
            <button className="btn" onClick={writeOwn}>
              ✎ Write my own
            </button>
          </div>

          {(from !== null || text) && (
            <div className="card space-y-3 border-gold/50">
              <div className="flex items-center gap-2">
                <span className="kicker">Your problem statement</span>
                <span className="chip">{from === null ? "Written by you" : edited ? `Draft ${from + 1}, edited` : `Draft ${from + 1}`}</span>
              </div>
              <textarea className="input text-base" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn-primary"
                  disabled={busy || !text.trim()}
                  onClick={() => run(() => api("/api/session", "PATCH", { id: session.id, action: "hmw_choose", text, from }))}
                >
                  {d.confirmed ? "Update statement" : "Lock the problem →"}
                </button>
                <button className="btn" disabled={busy} onClick={draft}>
                  Redraft
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {busy && d && <p className="text-sm text-gold animate-pulse">Working…</p>}
      {error && <p className="text-sm text-far">{error}</p>}
    </div>
  );
}
