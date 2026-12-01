"use client";
import { ArrowRight, FileDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { QUESTIONS, type Answers } from "../../../config/questions";
import { patch, type StepProps } from "./common";

// Question 4 is stored as one string: "<chip>" or "<chip>: <details>".
function splitChoice(value: string, options: readonly string[]) {
  const option = options.find((o) => value.startsWith(o)) ?? "";
  const details = option ? value.slice(option.length).replace(/^[\s:–-]+/, "") : value;
  return { option, details };
}
const joinChoice = (option: string, details: string) => (option ? (details ? `${option}: ${details}` : option) : details);

export default function QuestionsStep({ session, onUpdate }: StepProps) {
  const [a, setA] = useState<Answers>(session.answers);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const score = session.kind === "score";

  // Autosave while typing, so the operator view can follow along.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => patch({ ...session, answers: a }, { action: "set_answers", answers: a }).catch(() => setError("Your latest edit could not be saved. Check your connection, then use the main button to retry saving.")), 700);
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
    <div className="mx-auto max-w-[720px] space-y-8">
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

      <ol className="space-y-7">
        {QUESTIONS.map((q, i) => {
          const label = (
            <span className="flex gap-3">
              <span className="num w-5 shrink-0 text-xl font-semibold text-slate">{i + 1}</span>
              <span className="pt-0.5 font-medium">{q.label}</span>
            </span>
          );
          const body =
            "options" in q ? (
              (() => {
                const { option, details } = splitChoice(a[q.id], q.options);
                return (
                  <fieldset>
                    <legend className="mb-2">{label}</legend>
                    <div className="space-y-3 pl-8">
                      <div className="flex flex-wrap gap-2">
                        {q.options.map((o) => (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={option === o}
                            className={`btn ${option === o ? "btn-selected" : ""}`}
                            onClick={() => setA({ ...a, [q.id]: joinChoice(o, details) })}
                          >
                            {o}
                          </button>
                        ))}
                      </div>
                      <label className="block">
                        <span className="label">Details (optional)</span>
                        <input
                          className="input mt-1"
                          placeholder="e.g. two Shenzhen manufacturers who can customise existing hardware"
                          value={details}
                          onChange={(e) => setA({ ...a, [q.id]: joinChoice(option, e.target.value) })}
                        />
                      </label>
                    </div>
                  </fieldset>
                );
              })()
            ) : (
              <>
                <label htmlFor={q.id} className="mb-2 block">
                  {label}
                </label>
                <div className="pl-8">
                  {q.id === "q2" ? (
                    <input id={q.id} className="input" placeholder={q.placeholder} value={a[q.id]} onChange={(e) => setA({ ...a, [q.id]: e.target.value })} />
                  ) : (
                    <textarea
                      id={q.id}
                      className="input"
                      rows={q.id === "q1" || q.id === "q3" ? 3 : 2}
                      placeholder={q.placeholder}
                      value={a[q.id]}
                      onChange={(e) => setA({ ...a, [q.id]: e.target.value })}
                    />
                  )}
                </div>
              </>
            );
          return <li key={q.id}>{body}</li>;
        })}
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
          {score ? "Continue to your ideas" : "Build my brief"}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        {!complete && <span className="text-xs text-slate">Answer all six to continue.</span>}
      </div>
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}
