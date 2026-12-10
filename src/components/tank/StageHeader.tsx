"use client";
// The heading block of a stage, and the "continue" block at its foot. Every stage states the
// course concept it makes visible in one line, which opens to the fuller explanation (DESIGN.md section 10).
import Link from "next/link";
import { ArrowRight, ChevronRight, Lock } from "lucide-react";
import { lockReason, stageAfter, stageInfo, stagePath, type StageId } from "@/lib/tank/flow";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useTank } from "./TankProvider";

export function StageHeader({ stage, title, intro, children, className }: { stage: StageId; title?: string; intro?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  const info = stageInfo(stage);
  const task = intro ?? info.task;
  return (
    // Short on purpose: the title, one instruction sentence, and the one-line course concept, which
    // opens ("Why this stage") to the fuller explanation. The stage's own work starts right after.
    <div className={cn("flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="max-w-[820px]">
        <p className="dt-label">
          Stage {info.n} <span className="mx-1 text-faded">/</span> {info.title}
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl">{title ?? info.verb}</h1>
        {task && <p className="mt-1 text-[15px] text-mist-hi">{task}</p>}
        <details className="group mt-1 text-sm">
          <summary className="flex min-h-6 cursor-pointer list-none items-start gap-1 py-0.5 text-mist transition-colors hover:text-foam [&::-webkit-details-marker]:hidden">
            <ChevronRight className="mt-0.5 size-4 shrink-0 transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
            <span>
              <span className="font-medium text-mist-hi">Why this stage: </span>
              {info.concept || info.principle}
            </span>
          </summary>
          <div className="mt-2 ml-5 max-w-[720px] space-y-2 rounded-lg border border-line bg-navy px-4 py-3 text-mist-hi">
            {info.about && <p>{info.about}</p>}
            <p>{info.principle}</p>
          </div>
        </details>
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
  if (!next) return null;
  const info = stageInfo(next);
  const reason = lockReason(next, session);
  if (reason)
    return (
      <p className={cn("flex items-start gap-2 border-t border-line pt-4 text-sm text-mist print:hidden", className)}>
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
    <div className={cn("sticky bottom-0 z-30 -mx-6 flex flex-col items-start gap-2 border-t border-line bg-abyss/95 px-6 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:-mx-8 lg:px-8 print:hidden", className)}>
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
