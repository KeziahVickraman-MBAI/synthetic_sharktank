"use client";
// Stage 2: play. Deal a hand of four rule-break cards, pick one (or write your own) as the
// provocation, and optionally turn over the wild card for an eccentric persona.
import { useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { Layers, Lock } from "lucide-react";
import { demoDealsLeft, hands, playLocked } from "@/lib/tank/playDeck";
import type { Provocation } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { Button } from "@/components/ui/button";
import { rise, stagger } from "@/components/ui/motion";
import { Panel } from "@/components/ui/panel";
import { Ping, Sonar } from "@/components/ui/sonar";
import BriefPeek from "./BriefPeek";
import OwnRule from "./OwnRule";
import RuleCard, { KINDS, StaticRuleCard } from "./RuleCard";
import WildCard, { StaticPersonaCard } from "./WildCard";

const INTRO = "Sensible thinking gives sensible, average products. So before any model sees your brief, you break one of its rules on purpose, just for a while, to see what turns up.";
const KIND_LINE = (["goal", "constraint", "environment", "borrow"] as const).map((k) => KINDS[k].gloss).join(", ");

export default function PlayScreen() {
  const { session, call, act, busy } = useTank();
  const [dealError, setDealError] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const brief = session.brief;

  if (!brief)
    return (
      <div className="space-y-12">
        <StageHeader stage="play" intro={INTRO} />
        <Panel className="dt-prose">
          <p>There is no brief to play with yet.</p>
          <Button asChild variant="primary" className="mt-4">
            <Link href={`/tank/${session.id}/brief`}>Go to the brief</Link>
          </Button>
        </Panel>
        <StageNext from="play" />
      </div>
    );

  const chosen = brief.provocation;

  if (playLocked(session))
    return (
      <div className="space-y-12">
        <StageHeader stage="play" intro={INTRO} />
        <p className="flex items-start gap-2 text-[15px] text-mist-hi">
          <Lock className="mt-1 size-4 shrink-0" aria-hidden />
          Locked: ideas have been generated from this brief, so its provocation and persona can no longer change. Start a new session to try a different rule.
        </p>
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="min-w-0">
            <p className="dt-label mb-3">The rule you broke</p>
            {chosen ? <StaticRuleCard card={chosen} /> : <Panel>No provocation was chosen.</Panel>}
          </div>
          <div className="min-w-0">
            <p className="dt-label mb-3">The wild card</p>
            {brief.persona ? <StaticPersonaCard persona={brief.persona} /> : <Panel>No persona. The wild card was not played.</Panel>}
          </div>
          <div className="min-w-0">
            <p className="dt-label mb-3">In the brief</p>
            <BriefPeek brief={brief} />
          </div>
        </div>
        <StageNext from="play" />
      </div>
    );

  const allHands = hands(session.play.cards);
  const hand = allHands.at(-1) ?? [];
  const earlier = allHands.slice(0, -1).flat();
  const dealing = busy("play:deal");
  const picking = busy("choose_provocation");
  const deckEmpty = session.mode === "demo" && demoDealsLeft(session) === 0;
  const waitLine = session.mode === "live" ? "A model is writing four cards for your brief. This can take a minute." : "Picking four cards for your brief.";

  const deal = async () => {
    setDealError(null);
    try {
      await call("play", { action: "deal" }, { quiet: true });
    } catch (e) {
      setDealError((e as Error).message);
    }
  };
  const pick = async (card: Provocation) => {
    setPickError(null);
    try {
      await act("choose_provocation", { card }, { quiet: true });
    } catch (e) {
      setPickError((e as Error).message);
    }
  };
  const ruleCard = (c: Provocation) => <RuleCard card={c} chosen={chosen?.id === c.id} dimmed={!!chosen && chosen.id !== c.id} busy={picking} onPick={pick} />;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-12">
        <StageHeader stage="play" intro={INTRO} />

        <section aria-labelledby="hand-title" className="space-y-6">
          {hand.length === 0 ? (
            <div className="dt-prose space-y-6">
              <h2 id="hand-title" className="text-3xl">
                Four cards, four rules to break.
              </h2>
              <p className="text-mist-hi">One card of each kind: {KIND_LINE}. Each is written for your brief. Pick the one that makes you slightly uncomfortable.</p>
              {dealing ? (
                <Sonar label="Shuffling the deck" detail={waitLine} className="items-start text-left" />
              ) : (
                <Button variant="primary" size="lg" onClick={deal}>
                  <Layers aria-hidden />
                  Deal me four cards
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="dt-label">
                    Hand {allHands.length}
                    {chosen ? "" : " · pick one"}
                  </p>
                  <h2 id="hand-title" className="mt-3 text-3xl">
                    {chosen ? "That is your rule to break." : "Which rule will you break?"}
                  </h2>
                </div>
                <div className="flex flex-col items-start gap-1 sm:items-end">
                  <Button variant="secondary" disabled={dealing || deckEmpty} onClick={deal}>
                    {dealing ? <Ping /> : <Layers aria-hidden />}
                    {dealing ? "Shuffling the deck" : "Deal again"}
                  </Button>
                  {dealing && session.mode === "live" && <p className="text-sm text-mist">{waitLine}</p>}
                  {deckEmpty && <p className="text-sm text-mist">That was the whole deck. Pick a card, or write your own.</p>}
                </div>
              </div>
              <motion.ul key={allHands.length} variants={stagger} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {hand.map((c) => (
                  <motion.li key={c.id} variants={rise}>
                    {ruleCard(c)}
                  </motion.li>
                ))}
              </motion.ul>
            </>
          )}
          {dealError && (
            <p role="alert" className="text-sm text-coral">
              {dealError}
            </p>
          )}
          {pickError && (
            <p role="alert" className="text-sm text-coral">
              {pickError}
            </p>
          )}

          {earlier.length > 0 && (
            <details>
              <summary className="inline-flex min-h-11 items-center text-[15px] font-medium text-mist-hi hover:text-foam">
                Earlier cards ({earlier.length}){chosen && earlier.some((c) => c.id === chosen.id) ? `: your provocation, “${chosen.title}”, is here` : ""}
              </summary>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {earlier.map((c) => (
                  <li key={c.id}>{ruleCard(c)}</li>
                ))}
              </ul>
            </details>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <OwnRule chosen={chosen} dimmed={!!chosen && chosen.source !== "user"} />
            <div className="min-w-0 space-y-3">
              <p className="text-[15px] text-mist-hi" aria-live="polite">
                {chosen
                  ? `Saved in your brief as the provocation: “${chosen.title}”. Every platform idea will be pushed through it. Pick another card at any time to change it.`
                  : `Nothing chosen yet. ${hand.length ? "Pick a card" : "Deal a hand and pick a card"}, or write your own: your choice is saved in the brief as its provocation.`}
              </p>
              <BriefPeek brief={brief} />
            </div>
          </div>
        </section>

        <WildCard />
        <StageNext from="play" />
      </div>
    </MotionConfig>
  );
}
