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
    <section aria-labelledby="review-title" className="dt-prose space-y-5">
      {/* The action comes first, so it is in view without scrolling past the five answers. */}
      <div className="space-y-4">
        <div>
          <p className="dt-label">Your five answers</p>
          <h2 id="review-title" className="mt-1 text-2xl">
            Read them back.
          </h2>
          <p className="mt-1 text-mist-hi">If they say what you mean, build the brief. It becomes one structured record (JSON) that every model receives.</p>
        </div>
        {rebuilding && <p className="text-sm text-mist">Building again rewrites the brief from these answers, including any edits you made to it. Your what-if card and persona are kept.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={busy || missing > 0} onClick={onBuild}>
            {busy ? "Building…" : rebuilding ? "Rebuild my brief" : "Build my brief"}
            <ArrowRight aria-hidden />
          </Button>
          {rebuilding && (
            <Button variant="ghost" onClick={onCancel}>
              Back to my brief
            </Button>
          )}
          {missing > 0 && <span className="text-sm text-mist">Answer every question first ({missing} left).</span>}
        </div>
        {error && (
          <p role="alert" className="text-sm text-coral">
            {error}
          </p>
        )}
      </div>
      <Panel pad="none">
        <dl className="divide-y divide-line">
          {BRIEF_QUESTIONS.map((q, i) => (
            <div key={q.id} className="flex items-start gap-4 px-5 py-4">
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
    </section>
  );
}
