"use client";
// Stage 1: the five answers read back, before they are turned into the structured brief.
import { ArrowRight } from "lucide-react";
import { BRIEF_QUESTIONS } from "../../../../config/tank/questions";
import type { BriefAnswers } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { answered } from "./QuestionWalk";

export default function AnswersReview({
  draft,
  rebuilding,
  busy,
  error,
  onChange,
  onBuild,
  onCancel,
}: {
  draft: BriefAnswers;
  /** A brief already exists: building again rewrites it. */
  rebuilding: boolean;
  busy: boolean;
  error: string | null;
  onChange: (step: number) => void;
  onBuild: () => void;
  onCancel: () => void;
}) {
  const missing = BRIEF_QUESTIONS.filter((q) => !answered(draft[q.id])).length;
  return (
    <section aria-labelledby="review-title" className="dt-prose space-y-6">
      <div>
        <p className="dt-label">Your five answers</p>
        <h2 id="review-title" className="mt-3 text-3xl">
          Read them back.
        </h2>
        <p className="mt-3 text-mist-hi">
          If they say what you mean, build the brief. It becomes one structured record (JSON) that every model receives, so they all work on the same problem.
        </p>
      </div>
      <Panel pad="none">
        <dl className="divide-y divide-line">
          {BRIEF_QUESTIONS.map((q, i) => (
            <div key={q.id} className="flex items-start gap-4 p-5 sm:p-6">
              <span className="dt-num pt-0.5 text-sm text-mist">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <dt className="text-[15px] font-medium text-mist-hi">{q.label}</dt>
                <dd className="mt-1 break-words whitespace-pre-line text-foam">{draft[q.id].trim() || <span className="text-coral">Not answered yet</span>}</dd>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onChange(i)} aria-label={`Change answer ${i + 1}: ${q.label}`}>
                Change
              </Button>
            </div>
          ))}
        </dl>
      </Panel>
      {rebuilding && <p className="text-sm text-mist">Building again rewrites the brief from these answers, including any edits you made to it. Your rule-break card and persona are kept.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" size="lg" disabled={busy || missing > 0} onClick={onBuild}>
          {busy ? "Building…" : rebuilding ? "Rebuild my brief" : "Build my brief"}
          <ArrowRight aria-hidden />
        </Button>
        {rebuilding && (
          <Button variant="ghost" onClick={onCancel}>
            Back to my brief
          </Button>
        )}
      </div>
      {missing > 0 && <p className="text-sm text-mist">Answer every question first ({missing} left).</p>}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
    </section>
  );
}
