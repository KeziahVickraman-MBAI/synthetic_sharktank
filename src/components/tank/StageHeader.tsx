"use client";
// The heading block of a stage, and the "continue" block at its foot. Every stage names the course
// concept it makes visible, with the fuller explanation behind "Why this step?" (DESIGN.md section 10).
import Link from "next/link";
import { ArrowRight, ChevronRight, Lock } from "lucide-react";
import { lockReason, STAGE_IDS, stageAfter, stageInfo, stagePath, type StageId } from "@/lib/tank/flow";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { usePhoneNav } from "./PhoneNav";
import { useTank } from "./TankProvider";

export function StageHeader({ stage, title, intro, children, className }: { stage: StageId; title?: string; intro?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  const info = stageInfo(stage);
  const task = intro ?? info.task;
  const step = STAGE_IDS.indexOf(stage);
  return (
    // The same short block on every stage: where you are, the course concept in a few words, the
    // title, ONE instruction sentence, and "Why this step?" for the fuller explanation. The stage's
    // own work (and its one main action) starts right after.
    <div className={cn("workspace-heading flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="max-w-[820px]">
        <p className="phone-app-hide flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="dt-label">{step >= 0 ? `Step ${step + 1} of ${STAGE_IDS.length}` : "Earlier screen"}</span>
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl">{title ?? info.verb}</h1>
        {task && <p className="mt-1 text-[15px] text-mist-hi">{task}</p>}
        {(info.concept || info.about || info.principle) && (
          <details className="group mt-1 text-sm">
            <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 text-mist transition-colors hover:text-foam [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-4 shrink-0 transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
              Why this step?
            </summary>
            <div className="mt-1 ml-5 max-w-[720px] space-y-2 rounded-lg border border-line bg-navy px-4 py-3 text-mist-hi">
              <p className="dt-label">{info.label}</p>
              <p>{info.about || info.principle}</p>
              <a href="/resources" target="_blank" rel="noopener noreferrer" className="dt-link">Method, scoring and references</a>
            </div>
          </details>
        )}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}

/**
 * The way on to the next stage.
 * - Next stage locked: a quiet line at the foot of the page saying what is still needed. No button,
 *   so the stage's own action (Next, Build my brief, Bring in the Sharks…) is the only main one.
 * - Next stage open: a bar that stays at the bottom of the window with "Continue to …".
 * - `pending`: the next stage is open but a decision here is still expected (crown an idea): the
 *   bar stays, with a secondary button, so it does not compete with that decision.
 */
export function StageNext({ from, label, note, pending, className }: { from: StageId; label?: string; note?: string; pending?: string | null; className?: string }) {
  const { session } = useTank();
  const next = stageAfter(from);
  const info = next ? stageInfo(next) : null;
  const reason = next ? lockReason(next, session) : null;
  // On a phone this block is hidden; the bottom bar shows the same way on (PhoneNav.tsx).
  usePhoneNav(
    "stage",
    next && info
      ? reason
        ? { next: { label: info.title, disabled: true }, hint: `Next: ${info.title}. ${reason}` }
        : { next: { label: label ?? `Continue to ${info.title}`, href: stagePath(session.id, next), quiet: !!pending }, hint: pending ?? note ?? null }
      : null,
  );
  if (!next || !info) return null;
  if (reason)
    return (
      <p className={cn("phone-app-hide flex items-start gap-2 border-t border-line pt-4 text-sm text-mist print:hidden", className)}>
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <span className="font-medium text-mist-hi">
            Next: stage {info.n}, {info.title}.
          </span>{" "}
          {reason}
        </span>
      </p>
    );
  return (
    <div className={cn("workspace-next phone-app-hide sticky bottom-0 z-30 -mx-6 flex flex-col items-start gap-2 border-t border-line bg-abyss/95 px-6 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:-mx-8 lg:px-8 print:hidden", className)}>
      <p className="text-sm text-mist">{pending ?? note ?? `Next: stage ${info.n}, ${info.title.toLowerCase()}. ${info.verb}.`}</p>
      <Button asChild variant={pending ? "secondary" : "primary"}>
        <Link href={stagePath(session.id, next)}>
          {label ?? `Continue to ${info.title}`}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  );
}
