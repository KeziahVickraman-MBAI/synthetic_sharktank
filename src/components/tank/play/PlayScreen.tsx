"use client";
// Stage 2: Explore. One action: deal four what-if cards, pick one, continue. Writing your own
// what-if and the wild-card persona sit behind one quiet "More options" control.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { tankApi } from "@/lib/tank/clientSession";
import type { TankSession } from "@/lib/tank/types";
import { MotionConfig, motion } from "motion/react";
import { ChevronRight, Layers, Lock } from "lucide-react";
import { demoDealsLeft, hands, playLocked } from "@/lib/tank/playDeck";
import type { Provocation } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { Button } from "@/components/ui/button";
import { rise, stagger } from "@/components/ui/motion";
import { Panel } from "@/components/ui/panel";
import { Ping, Sonar } from "@/components/ui/sonar";
import OwnRule from "./OwnRule";
import RuleCard, { StaticRuleCard } from "./RuleCard";
import CustomIndustries from "../ideas/CustomIndustries";
import { OpenComparePanel } from "../OpenModelPicker";
import WildCard, { StaticPersonaCard } from "./WildCard";

export default function PlayScreen() {
  const { session, status, call, act, busy } = useTank();
  const router = useRouter();
  const [branching, setBranching] = useState(false);
  const [changeChoice, setChangeChoice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const brief = session.brief;
  const branch = async () => {
    setBranching(true);
    setError(null);
    try {
      const next = await tankApi<TankSession>("/api/tank/session", "POST", { id: session.id, action: "branch" });
      router.push(`/tank/${next.id}/play`);
    } catch (e) {
      setError((e as Error).message);
      setBranching(false);
    }
  };

  if (!brief)
    return (
      <div className="space-y-8">
        <StageHeader stage="play" />
        <Panel className="dt-prose">
          <p>There is no brief to explore yet.</p>
          <Button asChild variant="primary" className="mt-4">
            <Link href={`/tank/${session.id}/brief`}>Go to the brief</Link>
          </Button>
        </Panel>
      </div>
    );

  const chosen = brief.provocation;

  if (playLocked(session))
    return (
      <div className="space-y-8">
        <StageHeader stage="play" />
        <p className="flex items-start gap-2 text-[15px] text-mist-hi">
          <Lock className="mt-1 size-4 shrink-0" aria-hidden />
          These ideas use the what-if below. Try another in a separate exploration; your current ideas, prototypes and feedback stay saved here.
        </p>
        <div className="workspace-stack grid items-start gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <p className="dt-label mb-3">Your what-if</p>
            {chosen ? <StaticRuleCard card={chosen} /> : <Panel>No what-if was chosen.</Panel>}
          </div>
          {brief.persona && (
            <div className="min-w-0">
              <p className="dt-label mb-3">Your wild card</p>
              <StaticPersonaCard persona={brief.persona} />
            </div>
          )}
        </div>
        <div className="space-y-3">
          <Button variant="secondary" disabled={branching} onClick={branch}>{branching ? "Opening exploration…" : "Try another what-if"}</Button>
          {error && <p role="alert" className="text-sm text-coral">{error}</p>}
        </div>
        <StageNext from="play" />
      </div>
    );

  const hand = hands(session.play.cards).at(-1) ?? [];
  const dealing = busy("play:deal");
  const picking = busy("choose_provocation");
  const deckEmpty = session.mode === "demo" && demoDealsLeft(session) === 0;
  const waitLine = session.mode === "live" ? "A model is writing four cards for your brief. This can take a minute." : "Picking four cards for your brief.";

  const run = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const deal = () => run(() => call("play", { action: "deal" }, { quiet: true }));
  const pick = (card: Provocation) => run(async () => {
    await act("choose_provocation", { card }, { quiet: true });
    setChangeChoice(false);
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-8">
        <StageHeader stage="play" />

        {session.exploration_parent && <p className="text-sm text-mist">Your original run is saved. <Link className="dt-link" href={`/tank/${session.exploration_parent}/generate`}>Return to original ideas</Link></p>}
        {chosen && !changeChoice ? <section className="max-w-xl space-y-3" aria-label="Your chosen what-if">
          <StaticRuleCard card={chosen} />
          <Button variant="ghost" onClick={() => setChangeChoice(true)}>Change selection</Button>
        </section> : <section aria-labelledby="hand-title" className="space-y-6">
          {hand.length === 0 ? (
            <div className="dt-prose space-y-4">
              <h2 id="hand-title" className="sr-only">
                What-if cards
              </h2>
              <p className="text-mist-hi">Deal four what-if cards written for your brief, then pick the one that makes you slightly uncomfortable.</p>
              {dealing ? (
                <Sonar label="Dealing your cards" detail={waitLine} className="items-start text-left" />
              ) : (
                <Button variant="primary" size="lg" onClick={deal}>
                  <Layers aria-hidden />
                  Deal what-if cards
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id="hand-title" className="text-xl">
                  {chosen ? "Your what-if is chosen (only one is used)" : "Pick one card (only one is used)"}
                </h2>
                <Button variant="ghost" disabled={dealing || deckEmpty} onClick={deal} title={deckEmpty ? "That was the whole deck." : undefined}>
                  {dealing ? <Ping /> : <Layers aria-hidden />}
                  {dealing ? "Dealing your cards" : "Deal again"}
                </Button>
              </div>
              <motion.ul key={session.play.deals} variants={stagger} initial="hidden" animate="show" className="workspace-stack grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {hand.map((c) => (
                  <motion.li key={c.id} variants={rise}>
                    <RuleCard card={c} chosen={chosen?.id === c.id} dimmed={!!chosen && chosen.id !== c.id} busy={picking} onPick={pick} />
                  </motion.li>
                ))}
              </motion.ul>
              <p className="min-h-6 text-[15px] text-mist-hi" aria-live="polite">
                {chosen ? `Your what-if: “${chosen.title}”. Pick another card at any time to change it.` : ""}
              </p>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-coral">
              {error}
            </p>
          )}
        </section>}

        <details className="group border-t border-line pt-4">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-medium text-mist-hi hover:text-foam [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 shrink-0 transition-transform duration-200 ease-out group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
            More options (optional): write your own what-if, or play the wild card
          </summary>
          <div className="mt-4 space-y-8">
            <div className="max-w-xl">
              <OwnRule chosen={chosen} dimmed={!!chosen && chosen.source !== "user"} />
            </div>
            <WildCard />
          </div>
        </details>

        <details className="border-t border-line pt-3">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Change industries</summary>
          <div className="space-y-5 py-4">
            <p className="text-sm text-mist">{session.generation_industries?.length ? `Chosen: ${session.generation_industries.map(i => i.name).join(", ")}` : "Four industries will be suggested from your brief."}</p>
            <CustomIndustries saving onSubmit={industries => run(() => act("generation_settings", { industries }))} busy={busy("generation_settings")} disabled={false} replacing={false} />
            {!!session.generation_industries?.length && <Button variant="ghost" onClick={() => run(() => act("generation_settings", { industries: [] }))}>Use suggested industries</Button>}
            <details><summary className="min-h-11 cursor-pointer py-2 text-sm">Model settings</summary><p className="my-3 text-sm text-mist">{session.mode === "demo" ? "Sample run: scripted answers, no model calls." : `${status?.live_count ?? 0} of 3 generation models connected. Available models are used automatically.`}</p><OpenComparePanel result={session.open_compare ?? null} onRun={() => run(() => call("ideas", { action: "compare_open" }))} running={busy("ideas:compare_open")} error={null} /></details>
          </div>
        </details>
        {(hand.length > 0 || chosen) && <StageNext from="play" label="Generate my ideas" note="Your what-if will guide the ideas. Generation starts when you continue." />}
      </div>
    </MotionConfig>
  );
}
