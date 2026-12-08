"use client";
// One rule-break card. The whole card is a button: press it to make it the provocation.
import { Check, Compass, LockOpen, Magnet, PenLine, Target, type LucideIcon } from "lucide-react";
import type { Provocation, RuleBreakKind } from "@/lib/tank/types";
import { cn } from "@/lib/utils";

export const KINDS: Record<RuleBreakKind, { label: string; gloss: string; icon: LucideIcon }> = {
  goal: { label: "Goal", gloss: "change the goal", icon: Target },
  constraint: { label: "Constraint", gloss: "ignore a usual constraint", icon: LockOpen },
  environment: { label: "Environment", gloss: "use it somewhere absurd", icon: Compass },
  borrow: { label: "Borrow", gloss: "borrow from an unrelated field", icon: Magnet },
  custom: { label: "Your own", gloss: "a rule you wrote yourself", icon: PenLine },
};

const SOURCE: Record<Provocation["source"], string> = { deck: "From the deck", ai: "Written by a model for your brief", user: "Written by you" };

export function CardFace({ card, chosen }: { card: Provocation; chosen: boolean }) {
  const kind = KINDS[card.kind];
  return (
    <>
      <span className="dt-label flex items-center gap-2">
        <kind.icon className="size-4" aria-hidden />
        {kind.label}
        <span className="sr-only"> card: {kind.gloss}.</span>
      </span>
      <span className="mt-4 block text-xl leading-tight font-semibold text-foam">{card.title}</span>
      <span className="mt-3 block flex-1 text-[15px] break-words text-mist-hi">{card.text}</span>
      <span className="mt-5 flex items-center justify-between gap-3 text-sm">
        {chosen ? (
          <span className="flex items-center gap-1.5 font-semibold text-foam">
            <Check className="size-4" aria-hidden />
            Your provocation
          </span>
        ) : (
          <span className="text-mist">{SOURCE[card.source]}</span>
        )}
      </span>
    </>
  );
}

const SHELL = "flex h-full w-full flex-col rounded-xl border bg-navy p-6 text-left";

export default function RuleCard({ card, chosen, dimmed, busy, onPick }: { card: Provocation; chosen: boolean; dimmed: boolean; busy: boolean; onPick: (card: Provocation) => void }) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      disabled={busy}
      onClick={() => onPick(card)}
      className={cn(
        SHELL,
        "transition duration-200 ease-out hover:border-line-strong disabled:cursor-wait",
        chosen ? "border-foam ring-1 ring-foam hover:border-foam" : "border-line",
        dimmed && "opacity-60 hover:opacity-100 focus-visible:opacity-100",
      )}
    >
      <CardFace card={card} chosen={chosen} />
    </button>
  );
}

/** The same card, read-only (the locked state). */
export function StaticRuleCard({ card }: { card: Provocation }) {
  return (
    <div className={cn(SHELL, "h-auto border-foam ring-1 ring-foam")}>
      <CardFace card={card} chosen />
    </div>
  );
}
