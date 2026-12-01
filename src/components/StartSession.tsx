"use client";
// Pick the session condition (logged on the session), then start.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { CONDITIONS, type Condition, type Session } from "@/lib/schemas";

export default function StartSession({ kind, initial }: { kind?: Session["kind"]; initial: Condition }) {
  const router = useRouter();
  const [condition, setCondition] = useState<Condition>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Our tool -> the full flow. Human-only / ChatGPT -> straight to scoring their ideas.
  const k = kind ?? (condition === "our_tool" ? "flow" : "score");

  async function start(demo = false) {
    setBusy(true);
    setError("");
    try {
      const s = await api<Session>("/api/session", "POST", demo ? { kind: "flow", condition: "our_tool", demo: true } : { kind: k, condition });
      router.push(`/session/${s.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4 text-left">
      <div>
        <div className="kicker">Session condition</div>
        <p className="text-xs text-muted mt-1">Logged with the session, so results can be compared by test condition.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {CONDITIONS.map((c) => (
          <button key={c.id} className={`btn ${condition === c.id ? "btn-selected" : ""}`} onClick={() => setCondition(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy} onClick={() => start()}>
          {k === "flow" ? "Start ideating →" : "Score ideas →"}
        </button>
        {!kind && (
          <button className="btn" disabled={busy} onClick={() => start(true)} title="The example seller is filled in; outputs come from the AI (or built-in samples)">
            ▶ Run the built-in demo
          </button>
        )}
      </div>
      {!kind && condition !== "our_tool" && (
        <p className="text-xs text-muted">Human-only and ChatGPT sessions skip ideation and go straight to scoring their ideas.</p>
      )}
      {error && <p className="text-sm text-far">{error}</p>}
    </div>
  );
}
