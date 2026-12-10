"use client";
// Above the viewer: where the selected model stands, in one row of labelled chips (print check,
// novelty, design scores, Sharks), with anything that needs attention in words below it. After a
// rework, a short status: the new version, what changed, what is happening now and what to do next.
// The words are worked out in src/lib/tank/prototypeSummary.ts.
import Link from "next/link";
import { Check, Clock, Repeat2, TriangleAlert } from "lucide-react";
import { HEADLINE_KEYS, DESIGN_DIMENSIONS } from "@/lib/tank/designReview";
import { stagePath } from "@/lib/tank/flow";
import { designScores, readiness, REWORK_STAGE_WORDS, reworkStage, sharksStatus, type ReadinessItem, type ReadinessTone } from "@/lib/tank/prototypeSummary";
import { REWORK_LABEL, versionOf } from "@/lib/tank/rework";
import type { Idea, PrintReport, TankSession } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Ping } from "@/components/ui/sonar";
import { Tip } from "@/components/ui/tooltip";

const CHIP: Record<ReadinessTone, string> = {
  ok: "border-line bg-navy",
  pending: "border-dashed border-line-strong bg-navy text-mist",
  warn: "border-coral/50 bg-coral-soft",
};
const ICON: Record<ReadinessTone, React.ReactNode> = {
  ok: <Check className="size-3.5 text-foam" aria-hidden />,
  pending: <Clock className="size-3.5 text-mist" aria-hidden />,
  warn: <TriangleAlert className="size-3.5 text-coral" aria-hidden />,
};

function Chip({ item, novelty }: { item: ReadinessItem; novelty?: number | null }) {
  return (
    <li className="max-w-full min-w-0">
      <Tip text={item.tip}>
        {/* Focusable so the explanation also opens from the keyboard. */}
        <span tabIndex={0} className={cn("inline-flex max-w-full min-h-8 flex-wrap items-center gap-x-1.5 rounded-2xl border px-3 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-cyan focus-visible:ring-offset-2", CHIP[item.tone])}>
          {ICON[item.tone]}
          <span className="text-mist">{item.label}</span>
          {item.key === "novelty" && typeof novelty === "number" ? <NoveltyBadge index={novelty} /> : <span className={cn(item.tone === "pending" ? "text-mist" : "text-foam", item.key === "design" && item.tone === "ok" && "dt-num")}>{item.value}</span>}
          {item.key === "novelty" && typeof novelty === "number" && <span className="dt-num text-mist">/ 100</span>}
        </span>
      </Tip>
    </li>
  );
}

export function ReadinessSummary({ idea, session, report, building, scoring, dirty }: { idea: Idea; session: TankSession; report: PrintReport | null; building: boolean; scoring: boolean; dirty: boolean }) {
  const r = readiness({ idea, session, report, building, scoring, dirty });
  const novelty = session.novelty?.points[idea.id]?.index;
  return (
    <div className="mt-3 space-y-2">
      <ul aria-label={`Where version ${r.version} stands`} className="flex flex-wrap gap-2">
        {r.items.map((it) => (
          <Chip key={it.key} item={it} novelty={novelty} />
        ))}
      </ul>
      {r.warnings.length > 0 && (
        <ul className="space-y-1" role="status">
          {r.warnings.map((w) => (
            <li key={w} className="flex items-start gap-2 text-sm text-coral">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {w}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** After a rework: the new version, what changed, its real status and the next step. */
export function ReworkStatus({ idea, session, building, scoring, onScore, onDismiss }: { idea: Idea; session: TankSession; building: boolean; scoring: boolean; onScore: () => void; onDismiss?: () => void }) {
  const last = idea.earlier?.at(-1);
  if (!last) return null;
  const v = versionOf(idea);
  const stage = reworkStage(idea, { building, scoring });
  const now = designScores(idea);
  const before = last.reworked_from === "prototype" && last.scores ? last.scores : null;
  const sharks = sharksStatus(session, idea);
  const label = (k: string) => DESIGN_DIMENSIONS.find((d) => d.key === k)!.label.toLowerCase();

  return (
    <section aria-label={`Version ${v} of ${idea.name}`} className="dt-solid mt-3 p-4">
      <p className="flex flex-wrap items-center gap-2 font-medium text-foam">
        <Repeat2 className="size-4 text-cyan" aria-hidden />
        Version {v} replaced version {v - 1}
        <span className="text-sm font-normal text-mist">Reworked from {REWORK_LABEL[last.reworked_from ?? "ideas"]}.</span>
      </p>
      {idea.change && <p className="mt-1 text-sm text-mist-hi">What changed: {idea.change}</p>}
      <p className="mt-2 flex items-center gap-2 text-sm text-foam" role="status" aria-live="polite">
        {(stage === "rebuilding" || stage === "scoring") && <Ping />}
        {REWORK_STAGE_WORDS[stage](v)}
      </p>
      {stage !== "ready" ? (
        <p className="mt-1 text-sm text-mist">There are no results for version {v} yet, so nothing is compared.</p>
      ) : (
        now && (
          <p className="mt-1 text-sm text-mist">
            {before ? `Design scores, version ${v - 1} then ${v}: ` : `Design scores for version ${v}: `}
            <span className="dt-num text-foam">{HEADLINE_KEYS.map((k) => (before ? `${label(k)} ${before[k]} → ${now[k]}` : `${label(k)} ${now[k]}`)).join(", ")}</span>
            {!before && ". The version before was not scored on the design, so there is nothing to compare."}
          </p>
        )
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {stage === "unscored" && (
          <Button variant="secondary" onClick={onScore}>
            Score the new version
          </Button>
        )}
        {stage === "unbuilt" && <span className="text-sm text-mist">Build it from the viewer.</span>}
        {stage === "ready" && sharks.state !== "current" && (
          <Button asChild variant="secondary">
            <Link href={stagePath(session.id, "sharks")}>{sharks.state === "stale" ? "Judge again with the Sharks" : "Take it to the Sharks"}</Link>
          </Button>
        )}
        {stage === "ready" && onDismiss && (
          <Button variant="ghost" onClick={onDismiss}>
            Done
          </Button>
        )}
      </div>
    </section>
  );
}
