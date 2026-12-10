"use client";
// "Your choices": a fold-out log of what the owner picked along the way (brief, what-if, industries,
// shuffles, kept ideas, augments), newest first, built from the session log (src/lib/tank/choiceLog.ts).
// From a step the owner can restore ideas that left the board, bring a removed industry back, or
// take an augmented idea back to the version before. None of these calls a model. Closed by
// default; whether it is open is remembered for this tab (sessionStorage).
import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight, History, RotateCcw, Star, Undo2 } from "lucide-react";
import { choiceSteps, restorableIds, type ChoiceStep, type RestoreGroup } from "@/lib/tank/choiceLog";
import type { Idea, TankSession } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Ping } from "@/components/ui/sonar";
import { useStored } from "./useStored";

export interface ChoiceLogProps {
  session: TankSession;
  onRestore: (ids: string[]) => void;
  onRevert: (ideaId: string, replacedAt: string) => void;
  onOpen: (idea: Idea) => void;
  onKeep: (idea: Idea) => void;
  /** The busy key of the action running now, if it is one of these ("ideas:restore:<ids>", "ideas:revert:<at>"). */
  isBusy: (key: string) => boolean;
  /** Another board action is running: these buttons wait. */
  working: boolean;
  error: string | null;
}

export const restoreKey = (ids: string[]) => `ideas:restore:${ids.join(",")}`;
export const revertKey = (replacedAt: string) => `ideas:revert:${replacedAt}`;

const time = (at: string) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function ChoiceLog({ session, ...p }: ChoiceLogProps) {
  const [stored, setStored] = useStored("session", `tank:${session.id}:choices-open`);
  const open = stored === "1";
  const steps = useMemo(() => choiceSteps(session), [session]);
  const undoable = steps.filter((x) => x.goBack || x.restore.some((g) => restorableIds(g).length)).length;
  if (!steps.length) return null;
  return (
    <section aria-label="Your choices" className="rounded-xl border border-line bg-navy">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="choice-log"
        onClick={() => setStored(open ? "0" : "1")}
        className="flex min-h-13 w-full items-center gap-3 rounded-xl px-4 text-left transition-colors duration-200 hover:bg-ocean"
      >
        <ChevronRight className={cn("size-4 shrink-0 text-mist transition-transform duration-200", open && "rotate-90")} aria-hidden />
        <History className="size-4 shrink-0 text-mist-hi" aria-hidden />
        <span className="text-[15px] font-semibold text-foam">Your choices</span>
        <span className="text-sm text-mist">
          <span className="dt-num">{steps.length}</span> {steps.length === 1 ? "step" : "steps"}
          {undoable > 0 && (
            <>
              {" "}
              · <span className="dt-num">{undoable}</span> can be undone
            </>
          )}
        </span>
        <span className="ml-auto hidden text-sm text-mist sm:inline">{open ? "Hide" : "Show what you picked along the way"}</span>
      </button>
      {open && (
        <div id="choice-log" className="border-t border-line px-4 pt-3 pb-4">
          <p className="text-sm text-mist">Newest first. Restore an idea that left the board, or take an augmented idea back to the version before. Nothing here calls a model.</p>
          {p.error && (
            <p role="alert" className="mt-2 text-sm text-coral">
              {p.error}
            </p>
          )}
          <ol className="mt-3 max-h-[60vh] space-y-0 overflow-y-auto pr-1">
            {[...steps].reverse().map((step, k) => (
              <Step key={step.key} n={steps.length - k} step={step} session={session} {...p} />
            ))}
          </ol>
          <p className="mt-3 border-t border-line pt-3 text-sm text-mist">
            Every prompt and reply behind these steps is in the{" "}
            <Link href={`/tank/${session.id}/log`} className="font-medium text-foam underline underline-offset-2">
              Log
            </Link>
            .
          </p>
        </div>
      )}
    </section>
  );
}

function Step({ n, step, session, onRestore, onRevert, onOpen, onKeep, isBusy, working }: { n: number; step: ChoiceStep; session: TankSession } & Omit<ChoiceLogProps, "session" | "error">) {
  const idea = step.idea?.onBoard ? (session.ideas.find((i) => i.id === step.idea!.id) ?? null) : null;
  const reverting = !!step.goBack && isBusy(revertKey(step.goBack.replacedAt));
  return (
    <li className="grid grid-cols-[1.5rem_1fr] gap-x-2 sm:grid-cols-[2.5rem_1fr] sm:gap-x-3 border-b border-line py-3 last:border-b-0">
      <div className="pt-0.5 text-right">
        <span className="dt-num text-sm text-mist">{n}</span>
      </div>
      <div className="min-w-0 space-y-1.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-foam">{step.title}</span>
          <span className="text-xs text-mist">
            {step.where} · <time dateTime={step.at}>{time(step.at)}</time>
          </span>
        </p>
        {step.detail && <p className="text-sm text-mist-hi">{step.detail}</p>}
        {step.said && (
          <p className="border-l-2 border-line-strong pl-3 text-sm text-mist-hi">
            <span className="text-mist">You wrote: </span>“{step.said}”
          </p>
        )}
        {step.restore.map((g) => (
          <Group key={g.industry?.id ?? "none"} group={g} onRestore={onRestore} isBusy={isBusy} working={working} />
        ))}
        {(idea || step.goBack) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {step.goBack && (
              <Button size="sm" disabled={working} onClick={() => onRevert(step.goBack!.ideaId, step.goBack!.replacedAt)}>
                {reverting ? <Ping /> : <Undo2 aria-hidden />}
                Go back to {step.goBack.name}
              </Button>
            )}
            {idea && !idea.shortlisted && step.type === "idea_unshortlisted" && (
              <Button size="sm" variant="ghost" disabled={working} onClick={() => onKeep(idea)}>
                <Star aria-hidden />
                Keep {idea.name} again
              </Button>
            )}
            {idea && (
              <Button size="sm" variant="ghost" onClick={() => onOpen(idea)}>
                Open {idea.name}
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function Group({ group, onRestore, isBusy, working }: { group: RestoreGroup } & Pick<ChoiceLogProps, "onRestore" | "isBusy" | "working">) {
  const ids = restorableIds(group);
  const name = group.industry?.name ?? "";
  return (
    <div className="rounded-lg bg-ocean px-3 py-2">
      <p className="text-xs text-mist">
        Left the board{name ? ` from ${name}` : ""}
        {group.offBoard && name ? `, which is not on the board now` : ""}
      </p>
      <ul className="mt-1.5 flex flex-wrap items-center gap-2">
        {group.ideas.map((x) =>
          x.state === "saved" ? (
            <li key={x.id}>
              <Button size="sm" disabled={working} onClick={() => onRestore([x.id])} title={group.offBoard ? `Bring ${x.name} back, with ${name}` : `Put ${x.name} back on the board`}>
                {isBusy(restoreKey([x.id])) ? <Ping /> : <RotateCcw aria-hidden />}
                Restore {x.name}
              </Button>
            </li>
          ) : (
            <li key={x.id} className="text-sm text-mist" title={x.state === "lost" ? "This idea left the board before ideas were saved, so it cannot come back." : undefined}>
              {x.name}
              {x.state === "back" ? " (back on the board)" : ""}
            </li>
          ),
        )}
        {ids.length > 1 && (
          <li>
            <Button size="sm" variant="ghost" disabled={working} onClick={() => onRestore(ids)}>
              {isBusy(restoreKey(ids)) ? <Ping /> : <RotateCcw aria-hidden />}
              {group.offBoard && name ? `Bring back ${name}` : `Restore all ${ids.length}`}
            </Button>
          </li>
        )}
      </ul>
    </div>
  );
}
