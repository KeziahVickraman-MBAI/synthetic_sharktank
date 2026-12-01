"use client";
// GATE 3: accept the recommendation, or override it and say why.
import { useState } from "react";
import { panelIdeas, results } from "@/lib/flow";
import { patch, type StepProps } from "./common";

export default function Gate3Step({ session, onUpdate }: StepProps) {
  const rec = session.panel!.recommendation.idea_id;
  const [choice, setChoice] = useState<string>(rec);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ranked = results(session);
  const override = choice !== rec;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      onUpdate(await patch(session, { action: "gate3", decision: override ? "override" : "accept", chosen_id: choice, reason }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="kicker">Gate 3 · Your decision</div>
        <h2 className="display text-5xl mt-1">Your call, not the Sharks&apos;</h2>
        <p className="text-sm text-muted mt-2">Accept the panel&apos;s recommendation, or choose differently.</p>
      </div>
      <div className="space-y-3">
        {panelIdeas(session).map((i) => {
          const r = ranked.find((x) => x.idea.id === i.id);
          const on = choice === i.id;
          return (
            <button
              key={i.id}
              onClick={() => setChoice(i.id)}
              className={`card flex w-full items-center gap-4 text-left transition hover:border-gold/60 ${on ? "border-gold! shadow-[0_0_30px_-12px_rgb(232_181_74/0.6)]" : ""}`}
            >
              <span className={`grid h-6 w-6 place-items-center rounded-full border ${on ? "border-gold bg-gold text-ocean" : "border-line"}`}>{on ? "✓" : ""}</span>
              <span className="flex-1">
                <span className="display text-2xl">{i.name}</span>
                {i.id === rec && <span className="chip ml-2 border-gold/50! text-gold!">Panel&apos;s recommendation</span>}
              </span>
              <span className="tabular-nums text-muted">{r?.total.toFixed(1)} / 45</span>
            </button>
          );
        })}
      </div>
      {override && (
        <label className="block">
          <span className="text-sm">Why are you choosing differently?</span>
          <textarea className="input mt-1" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      )}
      <button className="btn-primary" disabled={busy || (override && !reason.trim())} onClick={submit}>
        {override ? "Override and continue →" : "Accept recommendation →"}
      </button>
      {error && <p className="text-sm text-far">{error}</p>}
    </div>
  );
}
