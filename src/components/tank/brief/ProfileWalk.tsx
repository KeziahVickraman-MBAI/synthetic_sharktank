"use client";
// Stage 1, optional: the product profile, walked one section at a time (three sections, 3 to 4
// questions each). Every answer is optional. Answers autosave like the five brief questions.
// All the buttons sit in one row at the top right, so moving on never needs a scroll.
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PROFILE_QUESTIONS, PROFILE_SECTIONS } from "../../../../config/tank/questions";
import type { ProfileAnswers } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { rise } from "@/components/ui/motion";
import ExampleButton from "./ExampleButton";
import { usePhoneNav } from "../PhoneNav";
import type { SaveState } from "./QuestionWalk";

export const profileCount = (p: ProfileAnswers) => PROFILE_QUESTIONS.filter((q) => p[q.id].trim().length >= 3).length;

export default function ProfileWalk({
  section,
  draft,
  save,
  rebuilding,
  busy,
  error,
  onChange,
  onSection,
  exampleBusy,
  exampleError,
  onExample,
  onBack,
  onBuild,
}: {
  section: number;
  draft: ProfileAnswers;
  save: SaveState;
  rebuilding: boolean;
  busy: boolean;
  error: string | null;
  onChange: (id: keyof ProfileAnswers, value: string) => void;
  onSection: (section: number) => void;
  exampleBusy: boolean;
  exampleError: string | null;
  onExample: () => void;
  /** Back from the first section: to the read-back of the five answers. */
  onBack: () => void;
  onBuild: () => void;
}) {
  const sec = PROFILE_SECTIONS[section];
  const last = section === PROFILE_SECTIONS.length - 1;
  const [skipping, setSkipping] = useState(false);
  // On a phone, Back and Next/Build live in the bottom bar.
  usePhoneNav("step", {
    back: { label: "Back", onClick: () => (section === 0 ? onBack() : onSection(section - 1)) },
    next: last ? { label: busy ? "Building…" : rebuilding ? "Rebuild my brief" : "Build my brief", onClick: onBuild, disabled: busy } : { label: "Next", onClick: () => onSection(section + 1) },
    hint: null,
  });
  const done = (i: number) => PROFILE_SECTIONS[i].fields.some((f) => draft[f].trim().length >= 3);

  return (
    <section aria-label="Product profile" className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex items-center gap-4">
            <p className="dt-num text-sm whitespace-nowrap text-mist-hi" aria-live="polite">
              Part {section + 1} of {PROFILE_SECTIONS.length}
            </p>
            <ol className="flex gap-1.5">
              {PROFILE_SECTIONS.map((x, i) => (
                <li key={x.id}>
                  <button type="button" onClick={() => onSection(i)} aria-current={i === section ? "step" : undefined} aria-label={`Part ${i + 1}: ${x.title}${done(i) ? " (answered)" : ""}`} className="flex h-11 w-8 items-center sm:w-10">
                    <span className={cn("block h-1 w-full rounded-full", i === section ? "bg-cyan" : done(i) ? "bg-mist-hi" : "bg-line-strong")} />
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ExampleButton hasTyped={profileCount(draft) > 0} busy={exampleBusy} onExample={onExample} />
            <Button variant="ghost" className="phone-app-hide" onClick={() => (section === 0 ? onBack() : onSection(section - 1))}>
              <ArrowLeft aria-hidden />
              Back
            </Button>
            {!last && !skipping && (
              <Button variant="ghost" onClick={() => setSkipping(true)}>
                Skip the rest
              </Button>
            )}
            {last ? (
              <Button variant="primary" className="phone-app-hide" disabled={busy} onClick={onBuild}>
                {busy ? "Building…" : rebuilding ? "Rebuild my brief" : "Build my brief"}
                <ArrowRight aria-hidden />
              </Button>
            ) : (
              <Button variant="primary" className="phone-app-hide" onClick={() => onSection(section + 1)}>
                Next
                <ArrowRight aria-hidden />
              </Button>
            )}
          </div>
        </div>
        {!last && skipping && (
          <p className="flex flex-wrap items-center justify-end gap-2 text-sm text-mist-hi">
            Build the brief with what you have so far?
            <Button size="sm" variant="outline" disabled={busy} onClick={onBuild}>
              Yes, build it
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSkipping(false)}>
              Keep going
            </Button>
          </p>
        )}
        {(exampleError || error) && (
          <p role="alert" className="text-right text-sm text-coral">
            {exampleError ?? error}
          </p>
        )}
      </div>

      <motion.div key={sec.id} variants={rise} initial="hidden" animate="show" className="dt-prose space-y-6">
        <div>
          <h2 className="text-2xl leading-tight font-semibold tracking-tight text-foam sm:text-3xl">{sec.title}</h2>
          <p className="mt-2 text-mist-hi">{sec.blurb} Every question is optional: a rough answer is fine, and what you write shapes the ideas and the Sharks&rsquo; questions.</p>
        </div>
        {sec.fields.map((id) => {
          const q = PROFILE_QUESTIONS.find((x) => x.id === id)!;
          return (
            <Field key={id} htmlFor={`profile-${id}`} label={`${q.n}. ${q.label}`} help={q.help}>
              <Textarea id={`profile-${id}`} rows={3} maxLength={2000} value={draft[id]} placeholder={q.placeholder} onChange={(e) => onChange(id, e.target.value)} />
            </Field>
          );
        })}
        {save.state !== "idle" && (
          <p role="status" className={cn("text-sm text-mist", save.state === "error" && "text-coral")}>
            {save.state === "saving" ? "Saving…" : save.state === "saved" ? "Saved" : `Not saved: ${save.message}`}
          </p>
        )}
      </motion.div>
    </section>
  );
}
