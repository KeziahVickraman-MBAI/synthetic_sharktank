"use client";
// Stage 4: the design scores, in the first tab of the column beside the viewer. Clicking the 3D
// model brings them up with a short animation: usability, practicality and aesthetics count up and
// their bars fill, then the slide's full table follows row by row (practicality split into
// functionality and form, aesthetics joined by feel), each with one sentence of evidence.
// The review is asked for the first time the scores are shown for a build of the model.
import { useEffect, useRef, useState } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { MousePointerClick, RefreshCw, Repeat2 } from "lucide-react";
import { DESIGN_DIMENSIONS, DESIGN_MAX, HEADLINE_KEYS, reviewIsCurrent, type DesignReview } from "@/lib/tank/designReview";
import { providerInfo, type Idea } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EASE } from "@/components/ui/motion";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Ping } from "@/components/ui/sonar";
import { useTank } from "../TankProvider";
import { designFeedback, versionOf } from "@/lib/tank/rework";
import { ReworkBox } from "../rework/Rework";

type Tone = "cyan" | "coral" | "foam";
const tone = (n: number): Tone => (n >= 7 ? "cyan" : n <= 4 ? "coral" : "foam");
const TEXT: Record<Tone, string> = { cyan: "text-cyan", coral: "text-coral", foam: "text-foam" };
const FILL: Record<Tone, string> = { cyan: "bg-cyan", coral: "bg-coral", foam: "bg-foam" };

function who(r: DesignReview): string {
  if (r.demo) return "A scripted estimate from the measured model (sample run, no model was asked).";
  return `Scored by ${r.provider ? providerInfo(r.provider).label : "a model"}${r.model ? ` (${r.model})` : ""} from the built model and its measurements.`;
}

/** A number that counts up from 0 when it appears. */
function CountUp({ value, delay, still }: { value: number; delay: number; still: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (still) return;
    const c = animate(0, value, { duration: 0.8, delay, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
  }, [value, delay, still]);
  return <>{still ? value : shown}</>;
}

/** One of the three headline scores: the number counts up and the bar fills. */
function Headline({ label, score, k, still }: { label: string; score: number; k: number; still: boolean }) {
  const t = tone(score);
  const delay = 0.1 + k * 0.12;
  return (
    <motion.li
      initial={still ? false : { opacity: 0, y: 12, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, delay, ease: EASE }}
      className="rounded-lg border border-line bg-ocean px-2.5 py-2"
    >
      <p className="text-xs text-mist">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-1">
        <span className={cn("dt-num text-2xl font-semibold", TEXT[t])}>
          <CountUp value={score} delay={delay} still={still} />
        </span>
        <span className="dt-num text-xs text-mist">/ {DESIGN_MAX}</span>
      </p>
      <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-navy" aria-hidden>
        <motion.span className={cn("block h-full rounded-full", FILL[t])} initial={still ? false : { width: 0 }} animate={{ width: `${(score / DESIGN_MAX) * 100}%` }} transition={{ duration: 0.8, delay, ease: EASE }} />
      </span>
    </motion.li>
  );
}

export default function DesignScores({ idea, previewing, revealed, onReveal, replay, onReworked }: { idea: Idea; previewing: boolean; revealed: boolean; onReveal: () => void; replay: number; onReworked?: (ideaId: string) => void }) {
  const { call, busy } = useTank();
  const still = !!useReducedMotion();
  const m = idea.model3d;
  const key = `cad:review:${idea.id}`;
  const working = busy(key);
  const current = reviewIsCurrent(m);
  const review = m?.review ?? null;
  const asked = useRef<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [improving, setImproving] = useState(false);

  const ask = (force = false) => {
    setFailed(null);
    return call("cad", { action: "review", ideaId: idea.id, force }, { key, quiet: true }).catch((e: Error) => setFailed(e.message));
  };

  // Score it the first time the scores are shown for this build of the model.
  useEffect(() => {
    if (!revealed || !m?.hash || !m.report || current || working || asked.current === m.hash) return;
    asked.current = m.hash;
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, m?.hash, current]);

  if (!m?.report)
    return (
      <Panel tone="solid">
        <PanelLabel>AI design review</PanelLabel>
        <p className="mt-2 text-sm text-mist">Build the 3D model first: the scores are worked out from the built model.</p>
      </Panel>
    );

  if (!revealed)
    return (
      <Panel tone="solid" className="text-center">
        <MousePointerClick className="mx-auto size-8 text-cyan" aria-hidden />
        <p className="mt-3 font-medium text-foam">AI design review</p>
        <p className="mt-1 text-sm text-mist">Usability, practicality and aesthetics, out of {DESIGN_MAX}, on the course&rsquo;s design dimensions.</p>
        <Button variant="primary" size="sm" className="mt-4" onClick={onReveal}>
          Review this design
        </Button>
      </Panel>
    );

  return (
    <motion.div key={`${replay}:${review?.at ?? "none"}`} initial={still ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }}>
      <Panel tone="solid" aria-label={`AI design review for ${idea.name}`}>
        <PanelLabel>AI design review</PanelLabel>
        <p className="mt-1 text-sm text-mist">Out of {DESIGN_MAX}, on the course&rsquo;s design dimensions.</p>

        {!review ? (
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
              {HEADLINE_KEYS.map((k, n) => (
                <Headline key={k} k={n} label={DESIGN_DIMENSIONS.find((x) => x.key === k)!.label} score={review.scores[k].score} still={still} />
              ))}
            </ul>

            <dl className="space-y-3 border-t border-line pt-3">
              {DESIGN_DIMENSIONS.map((d, n) => {
                const s = review.scores[d.key];
                return (
                  <motion.div
                    key={d.key}
                    initial={still ? false : { opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.5 + n * 0.08, ease: EASE }}
                    className={cn(d.parent && "border-l-2 border-line pl-3")}
                  >
                    <dt className="flex items-baseline justify-between gap-3">
                      <span className={cn("text-sm font-medium", d.parent ? "text-cyan" : "text-foam")}>
                        {d.label}
                        {d.note && <span className="font-normal text-mist"> ({d.note})</span>}
                      </span>
                      <span className={cn("dt-num shrink-0 text-sm font-semibold", TEXT[tone(s.score)])}>
                        {s.score}
                        <span className="text-xs font-normal text-mist">/{DESIGN_MAX}</span>
                      </span>
                    </dt>
                    <dd className="mt-0.5 text-xs text-mist">{d.question}</dd>
                    <dd className="mt-1 text-sm text-mist-hi">{s.reason}</dd>
                  </motion.div>
                );
              })}
            </dl>

            <motion.div initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 1 }} className="space-y-4">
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
              {idea.set === "platform" && current && (
                <div className="space-y-3 border-t border-line pt-3">
                  {!improving ? (
                    <>
                      <p className="text-sm text-mist">
                        Happy with version {versionOf(idea)}? Carry on to the Sharks. Or turn these scores into a new version first; this is optional.
                      </p>
                      <Button variant="secondary" aria-expanded={false} onClick={() => setImproving(true)}>
                        <Repeat2 aria-hidden />
                        Improve this version
                      </Button>
                    </>
                  ) : (
                    <ReworkBox
                      idea={idea}
                      from="prototype"
                      feedback={designFeedback(idea)}
                      intro="The new version gets a new 3D model, which is built and scored again. Compare the scores once they are in."
                      onCancel={() => setImproving(false)}
                      onDone={() => {
                        setImproving(false);
                        onReworked?.(idea.id);
                      }}
                    />
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </Panel>
    </motion.div>
  );
}
