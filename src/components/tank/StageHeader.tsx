"use client";
// The heading block of a stage, and the "continue" block at its foot. Every stage states the
// principle it makes visible (DESIGN.md section 10).
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { lockReason, stageAfter, stageInfo, stagePath, type StageId } from "@/lib/tank/flow";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useTank } from "./TankProvider";

export function StageHeader({ stage, title, intro, children, className }: { stage: StageId; title?: string; intro?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  const info = stageInfo(stage);
  return (
    // Kept short, so the stage's own work starts high on the first screen.
    <div className={cn("flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="max-w-[820px]">
        <p className="dt-label">
          Stage {info.n} <span className="mx-1 text-faded">/</span> {info.title}
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl">{title ?? info.verb}</h1>
        {intro && <p className="mt-2 text-[15px] text-mist-hi">{intro}</p>}
        <p className="mt-1 text-sm text-mist">
          <span className="font-medium text-mist-hi">Why this stage: </span>
          {info.principle}
        </p>
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}

/** "Continue to the next stage", or the reason it is still locked. */
export function StageNext({ from, label, note, className }: { from: StageId; label?: string; note?: string; className?: string }) {
  const { session } = useTank();
  const next = stageAfter(from);
  if (!next) return null;
  const info = stageInfo(next);
  const reason = lockReason(next, session);
  return (
    // Stays at the bottom of the window, so the way on is always in reach without scrolling.
    <div className={cn("sticky bottom-0 z-30 -mx-6 flex flex-col items-start gap-2 border-t border-line bg-abyss/95 px-6 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:-mx-8 lg:px-8 print:hidden", className)}>
      <p className="text-sm text-mist">{reason ?? note ?? `Next: stage ${info.n}, ${info.title.toLowerCase()}. ${info.verb}.`}</p>
      {reason ? (
        <Button variant="primary" disabled>
          {label ?? `Continue to ${info.title}`}
          <ArrowRight aria-hidden />
        </Button>
      ) : (
        <Button asChild variant="primary">
          <Link href={stagePath(session.id, next)}>
            {label ?? `Continue to ${info.title}`}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      )}
    </div>
  );
}
