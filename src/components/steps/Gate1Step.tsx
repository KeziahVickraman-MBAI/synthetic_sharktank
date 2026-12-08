"use client";
// GATE 1: the answers become an editable "How might we" problem statement.
// Ideas are only generated after the participant confirms it.
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { composeProblem } from "@/lib/flow";
import type { ProblemParts } from "@/lib/schemas";
import { QUESTIONS } from "../../../config/questions";
import { patch, type StepProps } from "./common";

const PARTS: { k: keyof ProblemParts; label: string; hint: string }[] = [
  { k: "customer", label: "Who is it for?", hint: "Your target customer" },
  { k: "need", label: "What should it solve?", hint: "The customer need" },
  { k: "goal", label: "What would success look like?", hint: "The outcome for your store" },
];

export default function Gate1Step({ session, onUpdate }: StepProps) {
  const [p, setP] = useState<ProblemParts>(session.problem.parts);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = useRef(true);

  useEffect(() => {
    if (first.current) return void (first.current = false);
    const t = setTimeout(() => patch({ ...session, problem: { ...session.problem, parts: p } }, { action: "set_problem", parts: p }).catch(() => setError("Your latest edit could not be saved. Check your connection, then use the main button to retry saving.")), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      onUpdate(await patch(session, { action: "confirm_problem", parts: p }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[760px] space-y-6">
      <header>
        <p className="label">Ideate · Your brief</p>
        <h2 className="heading mt-2 text-3xl">Check the brief before we pitch</h2>
        <p className="mt-3 text-base text-slate">
          Review these three points. Edit anything that doesn’t match what you have in mind.
        </p>
      </header>

      <section aria-label="Edit your pitch brief" className="rounded-lg border border-rule bg-sheet p-5 sm:p-7">
        <div className="space-y-6">
          {PARTS.map(({ k, label, hint }) => (
            <div key={k}>
              <label htmlFor={`brief-${k}`} className="block text-base font-semibold text-ink">
                {label}
                {p[k] !== session.problem.draft[k] && <span className="ml-2 text-xs font-normal text-slate">Edited</span>}
              </label>
              <p id={`brief-${k}-hint`} className="mt-0.5 text-sm text-slate">{hint}</p>
              <textarea
                id={`brief-${k}`}
                aria-describedby={`brief-${k}-hint`}
                className="input mt-2 min-h-24 resize-y border-slate/50 bg-sheet text-base! leading-relaxed"
                rows={3}
                disabled={busy}
                value={p[k]}
                onChange={(e) => setP({ ...p, [k]: e.target.value })}
              />
            </div>
          ))}
        </div>
        <div className="mt-6 border-t border-rule pt-5">
          <button className="btn-primary w-full sm:w-auto" disabled={busy || PARTS.some(({ k }) => !p[k].trim())} onClick={confirm}>
            {busy ? "Confirming…" : "Confirm brief & generate ideas"}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
          <p className="mt-2 text-sm text-slate">Next: three product ideas based on this brief.</p>
          {error && <p role="alert" className="mt-3 text-sm text-weak">{error}</p>}
        </div>
      </section>

      <div className="divide-y divide-rule border-y border-rule">
        <details className="py-1">
          <summary className="min-h-11 py-3 text-sm font-medium">Read the full problem statement</summary>
          <p className="pb-4 text-base leading-relaxed text-ink">{composeProblem(p)}</p>
        </details>
        <details className="py-1">
          <summary className="min-h-11 py-3 text-sm font-medium">Refer to your original answers</summary>
          <dl className="space-y-4 py-3">
            {QUESTIONS.map((q, i) => (
              <div key={q.id}>
                <dt className="text-sm font-medium text-slate">{i + 1}. {q.label}</dt>
                <dd className="mt-1 text-base leading-relaxed text-ink">{session.answers[q.id]}</dd>
              </div>
            ))}
          </dl>
          <button
            className="link mb-2 text-sm"
            disabled={busy}
            onClick={() => patch(session, { action: "edit_answers" }).then(onUpdate).catch((e) => setError(e.message))}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Edit original answers
          </button>
        </details>
      </div>
    </div>
  );
}
