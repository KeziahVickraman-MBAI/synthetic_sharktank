"use client";
import { ArrowRight, FileDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { QUESTIONS, type Answers } from "../../../config/questions";
import { patch, type StepProps } from "./common";

export default function QuestionsStep({ session, onUpdate }: StepProps) {
  const [a, setA] = useState<Answers>(session.answers);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const score = session.kind === "score";

  // Autosave while typing, so the operator view can follow along.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => patch({ ...session, answers: a }, { action: "set_answers", answers: a }).catch(() => {}), 700);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a]);

  async function run(fn: () => Promise<typeof session>) {
    if (timer.current) clearTimeout(timer.current); // the explicit action saves anyway
    setBusy(true);
    setError("");
    try {
      const s = await fn();
      setA(s.answers);
      onUpdate(s);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const complete = QUESTIONS.every((q) => a[q.id].trim());

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label">{score ? "Seller context" : "Six quick questions"}</div>
          <h2 className="heading text-[2rem] sm:text-[40px] mt-1">{score ? "Who are we judging for?" : "Tell us about your store"}</h2>
          <p className="text-sm text-slate mt-2">
            {score
              ? "The Sharks judge every idea against the same seller. Use the demo case to compare conditions fairly."
              : "We'll use this to propose a new physical product for your store."}
          </p>
        </div>
        <button className="btn" disabled={busy} onClick={() => run(() => patch(session, { action: "load_demo" }))}>
          <FileDown className="h-4 w-4" aria-hidden /> Load demo case
        </button>
      </div>

      <ol className="space-y-4">
        {QUESTIONS.map((q, i) => (
          <li key={q.id} className="card p-4! space-y-2">
            <label htmlFor={q.id} className="flex gap-3">
              <span className="num text-2xl font-semibold text-slate">{i + 1}</span>
              <span className="pt-1">{q.label}</span>
            </label>
            {"options" in q && (
              <div className="flex flex-wrap gap-2 pl-8">
                {q.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    className={`btn ${a[q.id].startsWith(o) ? "btn-selected" : ""}`}
                    onClick={() => setA({ ...a, [q.id]: a[q.id].startsWith(o) ? a[q.id] : o })}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}
            <textarea
              id={q.id}
              className="input"
              rows={2}
              placeholder={q.placeholder}
              value={a[q.id]}
              onChange={(e) => setA({ ...a, [q.id]: e.target.value })}
            />
          </li>
        ))}
      </ol>

      <div className="flex items-center gap-3">
        <button
          className="btn-primary"
          disabled={busy || !complete}
          onClick={() =>
            run(async () => {
              const saved = await patch(session, { action: "set_answers", answers: a });
              return patch(saved, { action: "confirm_answers" });
            })
          }
        >
          {score ? "Continue to your ideas" : "Continue to Gate 1"}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        {!complete && <span className="text-xs text-slate">Answer all six to continue.</span>}
      </div>
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}
