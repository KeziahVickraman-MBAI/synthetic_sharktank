"use client";
// Stage 1, one question at a time: the question in large type, its help line, one answer box,
// a progress row, Back and Next. Enter continues (Shift+Enter for a new line) on a keyboard.
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BRIEF_QUESTIONS } from "../../../../config/tank/questions";
import type { BriefAnswers } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { rise } from "@/components/ui/motion";

export interface SaveState {
  state: "idle" | "saving" | "saved" | "error";
  message?: string;
}

export const answered = (v: string) => v.trim().length >= 3;

export default function QuestionWalk({
  step,
  draft,
  save,
  editingOne,
  exampleBusy,
  exampleError,
  onChange,
  onStep,
  onNext,
  onExample,
}: {
  step: number;
  draft: BriefAnswers;
  save: SaveState;
  /** Came here from the review to change one answer: Next becomes Done. */
  editingOne: boolean;
  exampleBusy: boolean;
  exampleError: string | null;
  onChange: (value: string) => void;
  onStep: (step: number) => void;
  onNext: () => void;
  onExample: () => void;
}) {
  const q = BRIEF_QUESTIONS[step];
  const total = BRIEF_QUESTIONS.length;
  const value = draft[q.id];
  const [nudge, setNudge] = useState(false);
  const [confirmExample, setConfirmExample] = useState(false);
  const firstOpen = BRIEF_QUESTIONS.findIndex((x) => !answered(draft[x.id]));
  const reachable = (i: number) => firstOpen === -1 || i <= firstOpen;
  const hasTyped = BRIEF_QUESTIONS.some((x) => draft[x.id].trim());

  const next = () => {
    if (!answered(value)) return setNudge(true);
    setNudge(false);
    onNext();
  };

  return (
    <section aria-label="Questionnaire" className="dt-prose space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-4">
          <p className="dt-num text-sm text-mist-hi" aria-live="polite">
            Question {step + 1} of {total}
          </p>
          <ol className="flex gap-1.5">
            {BRIEF_QUESTIONS.map((x, i) => (
              <li key={x.id}>
                <button
                  type="button"
                  disabled={!reachable(i)}
                  onClick={() => onStep(i)}
                  aria-current={i === step ? "step" : undefined}
                  aria-label={`Question ${i + 1}: ${x.label}${answered(draft[x.id]) ? " (answered)" : ""}`}
                  className="flex h-11 w-8 items-center disabled:cursor-not-allowed sm:w-10"
                >
                  <span className={cn("block h-1 w-full rounded-full", i === step ? "bg-cyan" : answered(draft[x.id]) ? "bg-mist-hi" : "bg-line-strong")} />
                </button>
              </li>
            ))}
          </ol>
        </div>
        {!editingOne &&
          (confirmExample ? (
            <span className="flex flex-wrap items-center gap-2 text-sm text-mist-hi">
              This replaces your answers.
              <Button size="sm" variant="outline" disabled={exampleBusy} onClick={onExample}>
                Replace with the example
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmExample(false)}>
                Keep mine
              </Button>
            </span>
          ) : (
            <Button size="sm" variant="ghost" disabled={exampleBusy} onClick={() => (hasTyped ? setConfirmExample(true) : onExample())}>
              Use the example brief
            </Button>
          ))}
      </div>
      {exampleError && (
        <p role="alert" className="text-sm text-coral">
          {exampleError}
        </p>
      )}

      <motion.div key={q.id} variants={rise} initial="hidden" animate="show" className="space-y-4">
        <label htmlFor="brief-answer" className="block text-3xl leading-tight font-semibold tracking-tight text-foam sm:text-4xl">
          {q.label}
        </label>
        <p id="brief-help" className="text-lg text-mist-hi">
          {q.help}
        </p>
        <Textarea
          id="brief-answer"
          autoFocus
          rows={q.id === "constraints" ? 5 : 4}
          maxLength={2000}
          value={value}
          placeholder={q.placeholder}
          aria-describedby="brief-help brief-hint"
          className="text-lg"
          onChange={(e) => {
            setNudge(false);
            onChange(e.target.value);
          }}
          onKeyDown={(e) => {
            // On a phone the Enter key has to stay a new line: there is no Shift+Enter there.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || window.matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault();
            next();
          }}
        />
        <p id="brief-hint" className="flex min-h-6 flex-wrap justify-between gap-x-4 text-sm text-mist">
          <span className="hidden [@media(pointer:fine)]:inline">Enter to continue. Shift+Enter for a new line.</span>
          <span role="status" className={save.state === "error" ? "text-coral" : undefined}>
            {save.state === "saving" ? "Saving…" : save.state === "saved" ? "Saved" : save.state === "error" ? `Not saved: ${save.message}` : ""}
          </span>
        </p>
        {nudge && (
          <p role="alert" className="text-sm text-coral">
            Write a few words first. A rough answer is fine: you can change it later.
          </p>
        )}
      </motion.div>

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" disabled={step === 0 || editingOne} onClick={() => onStep(step - 1)}>
          <ArrowLeft aria-hidden />
          Back
        </Button>
        <Button variant="primary" onClick={next}>
          {editingOne ? "Done" : step === total - 1 ? "Review my answers" : "Next"}
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </section>
  );
}
