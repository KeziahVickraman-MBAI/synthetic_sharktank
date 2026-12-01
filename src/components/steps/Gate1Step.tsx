"use client";
// GATE 1: the answers become an editable "How might we" problem statement.
// Ideas are only generated after the participant confirms it.
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { composeProblem } from "@/lib/flow";
import type { ProblemParts } from "@/lib/schemas";
import { QUESTIONS } from "../../../config/questions";
import { patch, type StepProps } from "./common";

const PARTS: { k: keyof ProblemParts; label: string; hint: string }[] = [
  { k: "customer", label: "for [customer]", hint: "Who exactly is it for?" },
  { k: "need", label: "that [need]", hint: "What need or problem does it answer?" },
  { k: "goal", label: "so that [goal]", hint: "What makes it a win for your store?" },
];

export default function Gate1Step({ session, onUpdate }: StepProps) {
  const [p, setP] = useState<ProblemParts>(session.problem.parts);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = useRef(true);

  useEffect(() => {
    if (first.current) return void (first.current = false);
    const t = setTimeout(() => patch({ ...session, problem: { ...session.problem, parts: p } }, { action: "set_problem", parts: p }).catch(() => {}), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      onUpdate(await patch(session, { action: "confirm_problem", parts: p })); // the next screen starts generation
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <div className="label">Gate 1 · Your decision</div>
        <h2 className="heading text-[2rem] sm:text-[40px] mt-1">Is this the right problem?</h2>
        <p className="text-sm text-slate mt-2">
          We turned your answers into a problem statement. Edit any part until it is right. Ideas are only generated once you confirm.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <aside className="space-y-2 text-sm">
          <div className="label">Your answers</div>
          {QUESTIONS.map((q, i) => (
            <div key={q.id} className="rounded-md border border-rule bg-ink/40 p-3">
              <div className="text-xs text-slate">
                {i + 1}. {q.label}
              </div>
              <div className="text-ink">{session.answers[q.id]}</div>
            </div>
          ))}
        </aside>

        <div className="space-y-4">
          <div className="border-l-4 border-ink bg-sheet p-5">
            <div className="label">Problem statement</div>
            <p className="heading text-2xl mt-2   leading-tight text-ink">{composeProblem(p)}</p>
          </div>
          {PARTS.map(({ k, label, hint }) => (
            <label key={k} className="block">
              <span className="text-sm">
                <b className="text-ink">{label}</b> <span className="text-slate">· {hint}</span>
                {p[k] !== session.problem.draft[k] && <span className="chip ml-2">edited</span>}
              </span>
              <textarea className="input mt-1" rows={2} value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} />
            </label>
          ))}
          <button className="btn-primary" disabled={busy || PARTS.some(({ k }) => !p[k].trim())} onClick={confirm}>
            Confirm and generate three ideas
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
          {error && <p className="text-sm text-weak">{error}</p>}
        </div>
      </div>
    </div>
  );
}
