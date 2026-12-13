"use client";
// Stage 1: the five answers read back, before they are turned into the structured brief.
import { ArrowRight } from "lucide-react";
import { BRIEF_QUESTIONS } from "../../../../config/tank/questions";
import type { BriefAnswers } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import ExampleButton from "./ExampleButton";
import { usePhoneNav } from "../PhoneNav";
import { answered } from "./QuestionWalk";

export default function AnswersReview({
  draft,
  rebuilding,
  busy,
  error,
  onChange,
  profileCount,
  exampleBusy,
  exampleError,
  onExample,
  onProfile,
  onBuild,
  onCancel,
}: {
  draft: BriefAnswers;
  /** A brief already exists: building again rewrites it. */
  rebuilding: boolean;
  busy: boolean;
  error: string | null;
  onChange: (step: number) => void;
  /** How many of the ten product profile questions are answered. */
  profileCount: number;
  exampleBusy: boolean;
  exampleError: string | null;
  onExample: () => void;
  onProfile: () => void;
  onBuild: () => void;
  onCancel: () => void;
}) {
  const missing = BRIEF_QUESTIONS.filter((q) => !answered(draft[q.id])).length;
  // On a phone the main way on sits in the bottom bar.
  usePhoneNav("step", {
    back: rebuilding ? { label: "My brief", onClick: onCancel } : undefined,
    next: { label: "Follow-up questions", onClick: onProfile, disabled: busy || missing > 0 },
    hint: missing > 0 ? `Answer every question first (${missing} left).` : null,
  });
  return (
    <section aria-labelledby="review-title" className="space-y-4">
      {/* The heading on the left and every button at the top right, in view without scrolling past the five answers. */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 id="review-title" className="text-2xl">
            Confirm the problem to explore
          </h2>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ExampleButton
              hasTyped={
                BRIEF_QUESTIONS.some((q) => draft[q.id].trim()) ||
                profileCount > 0
              }
              busy={exampleBusy}
              label="Use the example brief and profile"
              onExample={onExample}
            />
            {rebuilding && (
              <Button variant="ghost" className="phone-app-hide" onClick={onCancel}>
                Back to my brief
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={busy || missing > 0}
              onClick={onBuild}
            >
              {busy
                ? "Building…"
                : rebuilding
                  ? "Rebuild my brief"
                  : "Skip follow-up questions and build brief"}
            </Button>
            <Button
              variant="primary"
              className="phone-app-hide"
              disabled={busy || missing > 0}
              onClick={onProfile}
            >
              {profileCount
                ? "Review follow-up questions"
                : "Continue to follow-up questions"}
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </div>
        {missing > 0 && (
          <p className="phone-app-hide text-right text-sm text-mist">
            Answer every question first ({missing} left).
          </p>
        )}
        {(exampleError || error) && (
          <p role="alert" className="text-right text-sm text-coral">
            {exampleError ?? error}
          </p>
        )}
      </div>
      <div className="space-y-6">
        <div className="dt-prose">
          <p className="text-mist-hi">
            Check your answers, then continue with the follow-up questions about the AI, build, pricing and requirements. You will review the finished brief before moving to Play.
          </p>
          {rebuilding && (
            <p className="mt-2 text-sm text-mist">
              Building again rewrites the brief from these answers, including
              any edits you made to it. Your what-if card and persona are kept.
            </p>
          )}
        </div>
        <Panel pad="none">
          {/* Two columns on wide screens, so the answers use the width of the page; the last spans both. */}
          <dl className="grid lg:grid-cols-2">
            {BRIEF_QUESTIONS.map((q, i) => (
              <div key={q.id} className={`flex items-start gap-4 border-line px-5 py-4 ${i < BRIEF_QUESTIONS.length - 1 ? "border-b" : ""} ${i % 2 === 0 && i < BRIEF_QUESTIONS.length - 1 ? "lg:border-r" : ""} ${BRIEF_QUESTIONS.length % 2 === 1 && i === BRIEF_QUESTIONS.length - 1 ? "lg:col-span-2" : ""}`}>
                <span className="dt-num pt-0.5 text-sm text-mist">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <dt className="text-[15px] font-medium text-mist-hi">
                    {q.label}
                  </dt>
                  <dd className="mt-1 break-words whitespace-pre-line text-foam">
                    {draft[q.id].trim() || (
                      <span className="text-coral">Not answered yet</span>
                    )}
                  </dd>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onChange(i)}
                  aria-label={`Change answer ${i + 1}: ${q.label}`}
                >
                  Change
                </Button>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </section>
  );
}
