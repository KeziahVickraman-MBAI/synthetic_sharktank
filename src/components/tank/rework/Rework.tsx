"use client";
// The rework loop on screen (src/lib/tank/rework.ts):
// - ReworkBox: the most useful feedback first (the rest behind "Show all feedback"), the Sharks'
//   suggestions to tick (all ticked to start; the unticked ones are left out), an optional note, a
//   plain sentence on what happens, and "Rework into version n".
// - VersionTrail: every version of an idea under a "Version history" disclosure, with the design
//   scores and the Sharks' scores each is known to have had. A change between two versions is shown
//   only when both have the same kind of result (src/lib/tank/prototypeSummary.ts).
import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Minus, RefreshCcw, Repeat2 } from "lucide-react";
import { designScores, measureWords, sharksStatus, trailRows, type Measure } from "@/lib/tank/prototypeSummary";
import { lensLabel } from "@/lib/tank/panel";
import { REWORK_LABEL, versionOf, type Feedback, type ReworkFrom, type SharkSuggestion } from "@/lib/tank/rework";
import type { Idea, TankSession } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Ping } from "@/components/ui/sonar";
import { useTank } from "../TankProvider";

export const reworkKey = (ideaId: string) => `rework:${ideaId}`;

/** The points to lead with: the first point and, when there is one, the suggested change. */
function leadPoints(points: string[]): { lead: string[]; rest: string[] } {
  const suggested = points.findIndex((p, k) => k > 0 && /^Suggested change:/.test(p));
  const lead = [points[0], ...(suggested > 0 ? [points[suggested]] : [])].filter(Boolean);
  return { lead, rest: points.filter((p) => !lead.includes(p)) };
}

/** Each Shark's suggested change, ticked to go into the next version. */
function Suggestions({ id, items, skip, onToggle, disabled }: { id: string; items: SharkSuggestion[]; skip: string[]; onToggle: (sharkId: string) => void; disabled: boolean }) {
  const used = items.filter((x) => !skip.includes(x.sharkId)).length;
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-foam">
        What the Sharks suggest changing{" "}
        <span className="font-normal text-mist">
          ({used} of {items.length} will go into the next version)
        </span>
      </legend>
      <ul className="mt-2 space-y-2">
        {items.map((x) => {
          const box = `${id}-s-${x.sharkId}`;
          return (
            <li key={x.sharkId}>
              <label htmlFor={box} className="flex cursor-pointer gap-3 rounded-lg bg-navy/70 p-3 text-sm">
                <input id={box} type="checkbox" className="mt-0.5 size-4 shrink-0 accent-cyan" checked={!skip.includes(x.sharkId)} onChange={() => onToggle(x.sharkId)} disabled={disabled} />
                <span className="min-w-0">
                  <span className="font-medium text-foam">{x.shark}</span>{" "}
                  <span className="text-mist">
                    to raise {lensLabel(x.lens).toLowerCase()} (<span className="dt-num">{x.score}</span>/10)
                  </span>
                  <span className="mt-0.5 block text-mist-hi">{x.text}.</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

function Points({ points }: { points: string[] }) {
  return (
    <ul className="space-y-1.5 text-sm text-mist-hi">
      {points.map((p) => (
        <li key={p} className="flex gap-2">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-cyan" aria-hidden />
          <span>{p}</span>
        </li>
      ))}
    </ul>
  );
}

export function ReworkBox({
  idea,
  feedback,
  from,
  intro,
  onDone,
  thenJudge,
  onCancel,
  className,
}: {
  idea: Idea;
  feedback: Feedback | null;
  from: Exclude<ReworkFrom, "ideas">;
  intro: string;
  onDone?: () => void;
  /** On the Sharks screen: the main button reworks and then has the Sharks judge the new version at once. */
  thenJudge?: () => void;
  /** When given, a "Cancel" button closes the form. */
  onCancel?: () => void;
  className?: string;
}) {
  const { call, busy, busyKeys } = useTank();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  // The Sharks whose suggestion the person unticked.
  const [skip, setSkip] = useState<string[]>([]);
  const toggle = (sharkId: string) => setSkip((v) => (v.includes(sharkId) ? v.filter((x) => x !== sharkId) : [...v, sharkId]));
  const working = busy(reworkKey(idea.id));
  const other = busyKeys.some((k) => k.startsWith("rework:") && k !== reworkKey(idea.id));
  const now = versionOf(idea);
  const next = now + 1;
  const id = `rework-${from}-${idea.id}`;
  const { lead, rest } = feedback ? leadPoints(feedback.points) : { lead: [], rest: [] };

  // Which button started the rework, so only that one shows it is working.
  const [judgeAfter, setJudgeAfter] = useState(!!thenJudge);
  const go = async (judge: boolean) => {
    setError(null);
    setJudgeAfter(judge);
    try {
      await call("rework", { ideaId: idea.id, from, note, skip }, { key: reworkKey(idea.id), quiet: true });
      setNote("");
      onDone?.();
      if (judge) thenJudge?.();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section aria-labelledby={`${id}-title`} className={cn("rounded-xl border border-cyan/40 bg-cyan-soft/40 p-4", className)}>
      <p id={`${id}-title`} className="flex items-center gap-2 font-medium text-foam">
        <Repeat2 className="size-4 text-cyan" aria-hidden />
        Rework version {now} into version {next}
      </p>
      <p className="mt-1 text-sm text-mist">{intro}</p>
      {feedback ? (
        <>
          <p className="mt-3 text-sm font-medium text-foam">What to fix first</p>
          <div className="mt-1.5">
            <Points points={lead} />
          </div>
          {rest.length > 0 && (
            <>
              <button type="button" aria-expanded={all} aria-controls={`${id}-all`} onClick={() => setAll((v) => !v)} className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-medium text-cyan hover:underline">
                <ChevronDown className={cn("size-4 transition-transform duration-200 motion-reduce:transition-none", all && "rotate-180")} aria-hidden />
                {all ? "Hide the rest of the feedback" : `Show all feedback (${rest.length} more)`}
              </button>
              {all && (
                <div id={`${id}-all`}>
                  <Points points={rest} />
                </div>
              )}
            </>
          )}
          {feedback.suggestions?.length ? <Suggestions id={id} items={feedback.suggestions} skip={skip} onToggle={toggle} disabled={working} /> : null}
          <Label htmlFor={id} className="mt-4 block text-sm">
            Your own direction <span className="font-normal text-mist">(optional)</span>
          </Label>
          <Textarea id={id} rows={2} className="mt-2" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="For example: keep it card-sized, but make the button easier to find" disabled={working} />
          <p className="mt-3 text-sm text-mist-hi">
            {thenJudge
              ? `Version ${next} replaces this version, and the Sharks judge it straight away with the same model as last time, starting from their last scores. This version stays in Version history.`
              : `Version ${next} will replace this version. This version stays in Version history.`}
          </p>
          {error && (
            <p role="alert" className="mt-2 text-sm text-coral">
              {error}
            </p>
          )}
          {/* In the Sharks dialog the buttons stay in view at its bottom edge while the suggestions scroll. */}
          <div className={cn("mt-3 flex flex-wrap items-center gap-3", thenJudge && "sticky -bottom-6 z-10 -mx-4 -mb-4 rounded-b-xl border-t border-line bg-navy px-4 pt-3 pb-6 sm:-bottom-8 sm:pb-8")}>
            <Button variant="primary" onClick={() => go(!!thenJudge)} disabled={working || other}>
              {working && (judgeAfter || !thenJudge) ? <Ping /> : <RefreshCcw aria-hidden />}
              {working && (judgeAfter || !thenJudge) ? "Reworking…" : thenJudge ? `Rework and judge version ${next}` : `Rework into version ${next}`}
            </Button>
            {thenJudge && (
              <Button variant="ghost" onClick={() => go(false)} disabled={working || other}>
                {working && !judgeAfter ? <Ping /> : null}
                {working && !judgeAfter ? "Reworking…" : "Rework only"}
              </Button>
            )}
            {onCancel && (
              <Button variant="ghost" onClick={onCancel} disabled={working}>
                Cancel
              </Button>
            )}
            {other && !working && <span className="text-sm text-mist">Another idea is being reworked. Wait for it to finish.</span>}
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-mist">{from === "prototype" ? "Score the design first: the rework is built from its scores." : "The Sharks have not judged this version yet."}</p>
      )}
    </section>
  );
}

function Delta({ d, against }: { d: number; against: number }) {
  if (d === 0)
    return (
      <span className="inline-flex items-center text-sm text-mist">
        <Minus className="size-3.5" aria-hidden />
        <span className="sr-only">no change from version {against}</span>
      </span>
    );
  const up = d > 0;
  return (
    <span className={cn("inline-flex items-center text-sm font-medium", up ? "text-cyan" : "text-coral")}>
      {up ? <ArrowUp className="size-3.5" aria-hidden /> : <ArrowDown className="size-3.5" aria-hidden />}
      <span className="sr-only">{up ? "up" : "down"} </span>
      {Math.abs(d)}
      <span className="sr-only"> from version {against}</span>
    </span>
  );
}

function MeasureLine({ kind, m, version }: { kind: "design" | "sharks"; m: Measure; version: number }) {
  if (m.state !== "scored") return <p className={cn("text-sm", m.state === "none" ? "text-faded" : "text-mist")}>{measureWords(kind, m)}</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mist">
      <span>{kind === "design" ? "Design scores" : "Sharks"}:</span>
      {m.values.map((v) => (
        <span key={v.label} className="inline-flex items-center gap-1">
          {kind === "design" && v.label.toLowerCase()} <span className="dt-num text-foam">{v.value}</span>/{v.max}
          {v.delta !== null && <Delta d={v.delta} against={version - 1} />}
        </span>
      ))}
    </p>
  );
}

/** Every version of the idea, first to current, in a closed "Version history". Nothing when there has been no rework yet. */
export function VersionTrail({ session, idea, focus, open, className }: { session: TankSession; idea: Idea; focus?: ReworkFrom; open?: boolean; className?: string }) {
  const rows = trailRows(idea, { design: designScores(idea), sharks: sharksStatus(session, idea) });
  if (rows.length < 2) return null;
  const kinds: ("design" | "sharks")[] = focus === "sharks" ? ["sharks", "design"] : ["design", "sharks"];
  return (
    <details open={open} className={cn("group rounded-lg border border-line", className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium text-foam [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-4 text-mist transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        Version history
        <span className="font-normal text-mist">({rows.length} versions, now v{rows.length})</span>
      </summary>
      <div className="space-y-2 px-3 pb-3">
        <p className="text-sm text-mist">Earlier versions are kept for reference. Opening this does not restore them: the current version is the one that moves on. A change is shown only where two versions have the same kind of result.</p>
        <ol aria-label={`Versions of ${idea.name}`} className="space-y-2">
          {rows.map((r) => (
            <li key={r.version} className={cn("rounded-lg border px-3 py-2", r.current ? "border-cyan bg-navy" : "border-line bg-ocean")}>
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="dt-num text-mist">v{r.version}</span>
                <span className="font-medium text-foam">{r.name}</span>
                {r.current && <span className="text-cyan">current</span>}
              </p>
              <div className="mt-1 space-y-0.5">
                {kinds.map((k) => (
                  <MeasureLine key={k} kind={k} m={r[k]} version={r.version} />
                ))}
              </div>
              {r.reworkedFrom && <p className="mt-1 text-sm text-mist">Reworked from {REWORK_LABEL[r.reworkedFrom]}.</p>}
              {r.current && r.change && <p className="mt-1 text-sm text-mist-hi">What changed: {r.change}</p>}
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
