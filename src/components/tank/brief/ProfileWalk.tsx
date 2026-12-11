"use client";
// Stage 1, optional: the product profile, walked one section at a time (three sections, 3 to 4
// questions each). Every answer is optional. Answers autosave like the five brief questions.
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
  const done = (i: number) => PROFILE_SECTIONS[i].fields.some((f) => draft[f].trim().length >= 3);

  return (
    <section aria-label="Product profile" className="dt-prose space-y-6">
      <ExampleButton hasTyped={profileCount(draft) > 0} busy={exampleBusy} error={exampleError} onExample={onExample} />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="dt-num text-sm text-mist-hi" aria-live="polite">
          Product profile: part {section + 1} of {PROFILE_SECTIONS.length}
        </p>
        <ol className="flex gap-1.5">
          {PROFILE_SECTIONS.map((x, i) => (
            <li key={x.id}>
              <button type="button" onClick={() => onSection(i)} aria-current={i === section ? "step" : undefined} aria-label={`Part ${i + 1}: ${x.title}${done(i) ? " (answered)" : ""}`} className="flex h-11 w-10 items-center sm:w-14">
                <span className={cn("block h-1 w-full rounded-full", i === section ? "bg-cyan" : done(i) ? "bg-mist-hi" : "bg-line-strong")} />
              </button>
            </li>
          ))}
        </ol>
      </div>

      <motion.div key={sec.id} variants={rise} initial="hidden" animate="show" className="space-y-6">
        <div>
          <h2 className="text-3xl leading-tight font-semibold tracking-tight text-foam sm:text-4xl">{sec.title}</h2>
          <p className="mt-2 text-lg text-mist-hi">{sec.blurb} Every question is optional: a rough answer is fine, and what you write shapes the ideas and the Sharks&rsquo; questions.</p>
        </div>
        {sec.fields.map((id) => {
          const q = PROFILE_QUESTIONS.find((x) => x.id === id)!;
          return (
            <Field key={id} htmlFor={`profile-${id}`} label={`${q.n}. ${q.label}`} help={q.help}>
              <Textarea id={`profile-${id}`} rows={3} maxLength={2000} value={draft[id]} placeholder={q.placeholder} onChange={(e) => onChange(id, e.target.value)} />
            </Field>
          );
        })}
        <p role="status" className={cn("min-h-6 text-sm text-mist", save.state === "error" && "text-coral")}>
          {save.state === "saving" ? "Saving…" : save.state === "saved" ? "Saved" : save.state === "error" ? `Not saved: ${save.message}` : ""}
        </p>
      </motion.div>

      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => (section === 0 ? onBack() : onSection(section - 1))}>
          <ArrowLeft aria-hidden />
          Back
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {!last &&
            (skipping ? (
              <span className="flex flex-wrap items-center gap-2 text-sm text-mist-hi">
                Build the brief with what you have so far?
                <Button size="sm" variant="outline" disabled={busy} onClick={onBuild}>
                  Yes, build it
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSkipping(false)}>
                  Keep going
                </Button>
              </span>
            ) : (
              <Button variant="ghost" onClick={() => setSkipping(true)}>
                Skip the rest
              </Button>
            ))}
          {last ? (
            <Button variant="primary" disabled={busy} onClick={onBuild}>
              {busy ? "Building…" : rebuilding ? "Rebuild my brief" : "Build my brief"}
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button variant="primary" onClick={() => onSection(section + 1)}>
              Next
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
