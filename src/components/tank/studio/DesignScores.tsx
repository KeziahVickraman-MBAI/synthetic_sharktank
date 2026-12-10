"use client";
// Stage 4: the design scores that pop up when you click the 3D model. Usability, practicality and
// aesthetics up top, then the slide's full table: practicality split into functionality and form,
// aesthetics joined by feel, each with one sentence of evidence from this design.
// The review is asked for the first time the card opens (and again after the model changes).
import { useEffect, useRef, useState } from "react";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { DESIGN_DIMENSIONS, DESIGN_MAX, HEADLINE_KEYS, reviewIsCurrent, type DesignReview } from "@/lib/tank/designReview";
import { providerInfo, type Idea } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Score } from "@/components/ui/score";
import { Ping } from "@/components/ui/sonar";
import { useTank } from "../TankProvider";

const tone = (n: number) => (n >= 7 ? "cyan" : n <= 4 ? "coral" : "foam");

function who(r: DesignReview): string {
  if (r.demo) return "A scripted estimate from the measured model (sample run, no model was asked).";
  return `Scored by ${r.provider ? providerInfo(r.provider).label : "a model"}${r.model ? ` (${r.model})` : ""} from the built model and its measurements.`;
}

/** The small button in the viewer's corner that opens the scores (the keyboard way in). */
export function DesignScoresButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" onClick={onClick} className="absolute bottom-2 left-2">
      <Sparkles aria-hidden />
      Design scores
    </Button>
  );
}

export default function DesignScores({ idea, previewing, onClose }: { idea: Idea; previewing: boolean; onClose: () => void }) {
  const { call, busy } = useTank();
  const m = idea.model3d;
  const key = `cad:review:${idea.id}`;
  const working = busy(key);
  const current = reviewIsCurrent(m);
  const review = m?.review ?? null;
  const asked = useRef<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const ask = (force = false) => {
    setFailed(null);
    return call("cad", { action: "review", ideaId: idea.id, force }, { key, quiet: true }).catch((e: Error) => setFailed(e.message));
  };

  // Score it the first time the card opens for this build of the model.
  useEffect(() => {
    if (!m?.hash || !m.report || current || working || asked.current === m.hash) return;
    asked.current = m.hash;
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.hash, current]);

  return (
    <section
      aria-label={`Design scores for ${idea.name}`}
      className="absolute top-16 right-3 z-10 max-h-[calc(100%-5.5rem)] w-[min(360px,calc(100%-24px))] overflow-y-auto rounded-xl border border-line bg-navy/95 p-4 shadow-lg backdrop-blur"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-semibold text-foam">Design scores</p>
          <p className="text-xs text-mist">Out of {DESIGN_MAX}, on the course&rsquo;s design dimensions.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close the design scores" className="-m-1 grid size-8 shrink-0 place-items-center rounded-md text-mist hover:bg-ocean hover:text-foam">
          <X className="size-4" aria-hidden />
        </button>
      </div>

      {!m?.report ? (
        <p className="mt-3 text-sm text-mist">Build the 3D model first: the scores are worked out from the built model.</p>
      ) : !review ? (
        <div className="mt-4 text-sm text-mist" role="status" aria-live="polite">
          {working || !failed ? (
            <span className="inline-flex items-center gap-2">
              <Ping /> Scoring usability, practicality and aesthetics…
            </span>
          ) : (
            <>
              <p className="text-coral">{failed}</p>
              <Button size="sm" className="mt-3" onClick={() => ask()}>
                Try again
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className={cn("mt-4 space-y-4", working && "opacity-60")} aria-busy={working}>
          <ul className="grid grid-cols-3 gap-2">
            {HEADLINE_KEYS.map((k) => {
              const d = DESIGN_DIMENSIONS.find((x) => x.key === k)!;
              const s = review.scores[k];
              return (
                <li key={k} className="rounded-lg border border-line bg-ocean px-2.5 py-2">
                  <p className="text-xs text-mist">{d.label}</p>
                  <Score value={s.score} max={DESIGN_MAX} bar tone={tone(s.score)} className="mt-0.5 w-full" />
                </li>
              );
            })}
          </ul>

          <dl className="space-y-3 border-t border-line pt-3">
            {DESIGN_DIMENSIONS.map((d) => {
              const s = review.scores[d.key];
              return (
                <div key={d.key} className={cn(d.parent && "border-l-2 border-line pl-3")}>
                  <dt className="flex items-baseline justify-between gap-3">
                    <span className={cn("text-sm font-medium", d.parent ? "text-cyan" : "text-foam")}>
                      {d.label}
                      {d.note && <span className="font-normal text-mist"> ({d.note})</span>}
                    </span>
                    <span className={cn("dt-num shrink-0 text-sm font-semibold", { cyan: "text-cyan", coral: "text-coral", foam: "text-foam" }[tone(s.score)])}>
                      {s.score}
                      <span className="text-xs font-normal text-mist">/{DESIGN_MAX}</span>
                    </span>
                  </dt>
                  <dd className="mt-0.5 text-xs text-mist">{d.question}</dd>
                  <dd className="mt-1 text-sm text-mist-hi">{s.reason}</dd>
                </div>
              );
            })}
          </dl>

          <div className="space-y-2 border-t border-line pt-3 text-sm">
            <p className="text-foam">{review.summary}</p>
            <p>
              <span className="text-mist">To raise the weakest score. </span>
              <span className="text-mist-hi">{review.improve}</span>
            </p>
          </div>

          <div className="space-y-2 border-t border-line pt-3">
            {!current && <p className="text-xs text-coral">The model has changed since these scores were given.</p>}
            {previewing && <p className="text-xs text-mist">The scores are for the saved dimensions, not the slider preview.</p>}
            <p className="text-xs text-mist">{who(review)}</p>
            <Button size="sm" variant={current ? "ghost" : "secondary"} onClick={() => ask(true)} disabled={working}>
              {working ? <Ping /> : <RefreshCw aria-hidden />}
              {working ? "Scoring…" : current ? "Score again" : "Score the new model"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
