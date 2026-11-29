"use client";
// M2 Observations vs insights (Discover). Left: what you told us. Right: what it
// might mean. The user accepts, edits or rejects every insight before moving on.
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { Insight, Session } from "@/lib/schemas";

function InsightRow({
  ins,
  busy,
  onSet,
}: {
  ins: Insight;
  busy: boolean;
  onSet: (status: string, text?: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(ins.text);
  const rejected = ins.status === "rejected";

  return (
    <li
      className={`card p-4! space-y-3 transition ${
        ins.status === "pending" ? "border-gold/50" : rejected ? "opacity-50" : "border-near/40"
      }`}
    >
      {editing ? (
        <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      ) : (
        <p className={rejected ? "line-through" : ""}>{ins.text}</p>
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">From observation {ins.based_on.join(", ")}</span>
        {ins.status !== "pending" && !editing && (
          <span className={`chip ${rejected ? "" : "border-near/50! text-near!"}`}>
            {ins.status === "edited" ? "Edited by you" : ins.status === "accepted" ? "Accepted" : "Rejected"}
          </span>
        )}
        <span className="ml-auto flex gap-2">
          {editing ? (
            <>
              <button className="btn-primary py-1!" disabled={busy || !text.trim()} onClick={() => (onSet("edited", text), setEditing(false))}>
                Save
              </button>
              <button className="btn" onClick={() => (setText(ins.text), setEditing(false))}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button className={`btn ${ins.status === "accepted" ? "btn-selected" : ""}`} disabled={busy} onClick={() => onSet("accepted")}>
                ✓ Rings true
              </button>
              <button className={`btn ${ins.status === "edited" ? "btn-selected" : ""}`} disabled={busy} onClick={() => setEditing(true)}>
                Edit
              </button>
              <button className={`btn ${rejected ? "btn-selected" : ""}`} disabled={busy} onClick={() => onSet("rejected")}>
                ✗ Not really
              </button>
            </>
          )}
        </span>
      </div>
    </li>
  );
}

export default function InsightsStep({ session, onUpdate }: { session: Session; onUpdate: (s: Session) => void }) {
  const d = session.discover;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
  const generate = () => run(() => api("/api/discover/insights", "POST", { id: session.id }));
  const patch = (body: object) => run(() => api("/api/session", "PATCH", { id: session.id, ...body }));

  useEffect(() => {
    if (!d && !started.current) {
      started.current = true;
      generate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pending = d?.insights.filter((i) => i.status === "pending").length ?? 0;

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <div className="kicker">Observations vs insights</div>
        <h2 className="display text-5xl mt-1">Read between the lines</h2>
        <p className="text-sm text-muted mt-2">
          On the left, only what you told us. On the right, what it <em>might</em> mean. You are the judge: keep the insights
          that ring true, fix the ones that are close, and throw out the rest. Only kept insights go forward.
        </p>
      </div>

      {!d ? (
        busy ? (
          <p className="text-sm text-gold animate-pulse">Reading between the lines…</p>
        ) : (
          <button className="btn-primary" onClick={generate}>
            Find insights
          </button>
        )
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-[2fr_3fr]">
            <section className="space-y-3">
              <h3 className="display text-2xl text-ink/80">What you told us</h3>
              <ol className="space-y-2">
                {d.observations.map((o, i) => (
                  <li key={i} className="flex gap-3 rounded-lg border border-line bg-ocean/40 p-3 text-sm">
                    <span className="display text-xl text-muted">{i + 1}</span>
                    <span className="text-ink/90">{o}</span>
                  </li>
                ))}
              </ol>
            </section>
            <section className="space-y-3">
              <h3 className="display text-2xl text-gold">What this might mean</h3>
              <ul className="space-y-3">
                {d.insights.map((ins) => (
                  <InsightRow
                    key={ins.id}
                    ins={ins}
                    busy={busy || d.confirmed}
                    onSet={(status, text) => patch({ action: "insight_set", insightId: ins.id, status, text })}
                  />
                ))}
              </ul>
            </section>
          </div>

          {!d.confirmed ? (
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn-primary" disabled={busy || pending > 0} onClick={() => patch({ action: "insights_confirm" })}>
                Frame the problem →
              </button>
              <button className="btn" disabled={busy} onClick={generate}>
                Try different insights
              </button>
              <span className="text-xs text-muted">{pending > 0 ? `${pending} still to decide` : "All decided"}</span>
            </div>
          ) : (
            <p className="text-sm text-muted">Insights confirmed.</p>
          )}
        </>
      )}
      {busy && d && <p className="text-sm text-gold animate-pulse">Working…</p>}
      {error && <p className="text-sm text-far">{error}</p>}
    </div>
  );
}
