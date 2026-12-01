"use client";
// GATE 3: accept the recommendation, or override it and say why.
import { ArrowRight, Check } from "lucide-react";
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
    <div className="space-y-4">
      <div>

        <h2 className="heading text-xl">Make your choice</h2>
        <p className="text-sm text-slate mt-2">Accept the panel&apos;s recommendation, or choose differently.</p>
      </div>
      <div className="space-y-3">
        {panelIdeas(session).map((i) => {
          const r = ranked.find((x) => x.idea.id === i.id);
          const on = choice === i.id;
          return (
            <button
              key={i.id}
              aria-pressed={on}
              onClick={() => setChoice(i.id)}
              className={`flex w-full items-start gap-3 rounded-md border border-rule p-3 text-left transition hover:border-action ${on ? "border-action! " : ""}`}
            >
              <span className={`grid h-6 w-6 place-items-center rounded-full border ${on ? "border-action bg-action text-paper" : "border-rule"}`}>{on ? <Check className="h-4 w-4" aria-hidden /> : null}</span>
              <span className="flex-1">
                <span className="block text-base font-semibold leading-snug">{i.name}</span>
                {i.id === rec && <span className="mt-1 block text-xs text-action">Panel’s pick</span>}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-slate">{r?.total.toFixed(1)} / 45</span>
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
      <button className="btn-primary w-full" disabled={busy || (override && !reason.trim())} onClick={submit}>
        {busy ? "Confirming…" : "Confirm my product"}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}
