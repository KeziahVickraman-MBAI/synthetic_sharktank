"use client";
// Stage 2: Explore. A 3-step strip (deal, pick, generate), one main deal card, then three optional
// tiles (write your own, wild card, industries) that each open their panel inline.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { tankApi } from "@/lib/tank/clientSession";
import type { TankSession } from "@/lib/tank/types";
import { MotionConfig, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Drama, Factory, Layers, Lock, PenLine, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { demoDealsLeft, hands, playLocked } from "@/lib/tank/playDeck";
import type { Provocation } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { Button } from "@/components/ui/button";
import { rise, stagger } from "@/components/ui/motion";
import { Panel } from "@/components/ui/panel";
import { Ping } from "@/components/ui/sonar";
import DealDeck from "@/components/tank/wait/DealDeck";
import OwnRule from "./OwnRule";
import RuleCard, { StaticRuleCard } from "./RuleCard";
import CustomIndustries from "../ideas/CustomIndustries";
import { OpenComparePanel } from "../OpenModelPicker";
import WildCard, { StaticPersonaCard } from "./WildCard";

/** How long the example run shows the deal animation (it has no model to wait for). */
const DEMO_DEAL_MS = 5000;

export default function PlayScreen() {
  const { session, status, call, act, busy } = useTank();
  const router = useRouter();
  const [branching, setBranching] = useState(false);
  const [changeChoice, setChangeChoice] = useState(false);
  const [extra, setExtra] = useState<"own" | "wild" | "industries" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The example run deals instantly; hold the deal animation a little (about one and a half shuffles), so it can be seen.
  const [holding, setHolding] = useState(false);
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
  const dealing = busy("play:deal") || holding;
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
  const deal = () =>
    run(async () => {
      if (session.mode !== "demo") return call("play", { action: "deal" }, { quiet: true });
      setHolding(true);
      try {
        await Promise.all([call("play", { action: "deal" }, { quiet: true }), new Promise((r) => setTimeout(r, DEMO_DEAL_MS))]);
      } finally {
        setHolding(false);
      }
    });
  const pick = (card: Provocation) => run(async () => {
    await act("choose_provocation", { card }, { quiet: true });
    setChangeChoice(false);
  });

  const extras = [
    {
      key: "own" as const,
      icon: PenLine,
      title: "Write your own",
      detail: "Have a what-if in mind? Use it instead of a card.",
      status: chosen?.source === "user" ? "In use" : null,
    },
    {
      key: "wild" as const,
      icon: Drama,
      title: "Add a wild card",
      detail: "Optional: an eccentric persona looks at your brief.",
      status: brief.persona ? brief.persona.name : null,
    },
    {
      key: "industries" as const,
      icon: Factory,
      title: "Change industries",
      detail: "Pick which industries the ideas borrow from.",
      status: session.generation_industries?.length ? `${session.generation_industries.length} chosen` : "Suggested",
    },
  ];
  const steps = [
    { label: "Deal four cards", done: hand.length > 0 || !!chosen },
    { label: "Pick one what-if", done: !!chosen },
    { label: "Generate ideas", done: false },
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-8">
        <StageHeader stage="play" />

        {session.exploration_parent && <p className="text-sm text-mist">Your original run is saved. <Link className="dt-link" href={`/tank/${session.exploration_parent}/generate`}>Return to original ideas</Link></p>}

        <ol className="flex flex-wrap items-center gap-x-3 gap-y-2" aria-label="Progress in this step">
          {steps.map((s, i) => (
            <li key={s.label} className="flex items-center gap-3" aria-current={i === current ? "step" : undefined}>
              <span className={cn("flex items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 text-sm font-medium", s.done ? "border-foam bg-foam text-navy" : i === current ? "border-foam text-foam" : "border-line text-mist")}>
                <span className={cn("grid size-6 place-items-center rounded-full text-xs", s.done ? "bg-navy text-foam" : i === current ? "bg-foam text-navy" : "bg-ocean")}>
                  {s.done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                {s.label}
              </span>
              {i < steps.length - 1 && <ArrowRight className="size-4 text-mist" aria-hidden />}
            </li>
          ))}
        </ol>

        {chosen && !changeChoice ? (
          <Panel pad="lg" className="space-y-4" aria-label="Your chosen what-if">
            <p className="dt-label">Your what-if</p>
            <div className="max-w-xl">
              <StaticRuleCard card={chosen} />
            </div>
            <Button variant="outline" onClick={() => setChangeChoice(true)}>
              <RefreshCw aria-hidden />
              Change selection
            </Button>
          </Panel>
        ) : (
          <section aria-labelledby="hand-title" aria-label="Dealing your cards">
            {hand.length === 0 ? (
              <Panel pad="lg" className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-ocean">
                    <Layers className="size-6 text-foam" aria-hidden />
                  </span>
                  <div className="max-w-xl space-y-1">
                    <h2 id="hand-title" className="text-xl font-semibold text-foam">
                      Start with four what-if cards
                    </h2>
                    <p className="text-[15px] text-mist-hi">Each card is written for your brief. Pick the one that makes you slightly uncomfortable.</p>
                  </div>
                </div>
                {dealing ? null : (
                  <Button variant="primary" size="lg" onClick={deal} className="sm:shrink-0">
                    <Layers aria-hidden />
                    Deal what-if cards
                  </Button>
                )}
              </Panel>
            ) : null}
            {dealing && (
              <div className="mt-6">
                <DealDeck detail={waitLine} />
              </div>
            )}
            {hand.length === 0 || dealing ? null : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <h2 id="hand-title" className="text-xl font-semibold">
                    {chosen ? "Your what-if is chosen (only one is used)" : "Pick one card (only one is used)"}
                  </h2>
                  <Button variant="outline" disabled={dealing || deckEmpty} onClick={deal} title={deckEmpty ? "That was the whole deck." : undefined}>
                    {dealing ? <Ping /> : <RefreshCw aria-hidden />}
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
              </div>
            )}
            {error && (
              <p role="alert" className="mt-4 text-sm text-coral">
                {error}
              </p>
            )}
          </section>
        )}

        <section aria-labelledby="extras-title" className="space-y-4">
          <div>
            <h2 id="extras-title" className="text-base font-semibold text-foam">More options</h2>
            <p className="text-sm text-mist">All optional. Skip these if the cards are enough.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {extras.map(({ key, icon: Icon, title, detail, status: badge }) => {
              const open = extra === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-expanded={open}
                  aria-controls={`extra-${key}`}
                  onClick={() => setExtra(open ? null : key)}
                  className={cn(
                    "flex min-h-11 w-full items-start gap-3 rounded-xl border bg-navy p-4 text-left transition-colors duration-200 ease-out hover:bg-ocean",
                    open ? "border-foam ring-1 ring-foam" : "border-line",
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-ocean">
                    <Icon className="size-5 text-foam" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foam">{title}</span>
                      {badge && <span className="rounded-full bg-ocean px-2 py-0.5 text-xs font-medium text-mist-hi">{badge}</span>}
                    </span>
                    <span className="mt-1 block text-sm text-mist">{detail}</span>
                  </span>
                  <ChevronDown className={cn("mt-1 size-4 shrink-0 text-mist transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
                </button>
              );
            })}
          </div>

          {extra === "own" && (
            <div id="extra-own" className="max-w-xl">
              <OwnRule chosen={chosen} dimmed={!!chosen && chosen.source !== "user"} />
            </div>
          )}
          {extra === "wild" && (
            <div id="extra-wild">
              <WildCard />
            </div>
          )}
          {extra === "industries" && (
            <Panel id="extra-industries" className="space-y-5">
              <p className="text-sm text-mist">{session.generation_industries?.length ? `Chosen: ${session.generation_industries.map(i => i.name).join(", ")}` : "Four industries will be suggested from your brief."}</p>
              <CustomIndustries saving onSubmit={industries => run(() => act("generation_settings", { industries }))} busy={busy("generation_settings")} disabled={false} replacing={false} />
              {!!session.generation_industries?.length && <Button variant="ghost" onClick={() => run(() => act("generation_settings", { industries: [] }))}>Use suggested industries</Button>}
              <details className="border-t border-line pt-2">
                <summary className="min-h-11 cursor-pointer py-2 text-sm">Model settings</summary>
                <p className="my-3 text-sm text-mist">{session.mode === "demo" ? "Sample run: scripted answers, no model calls." : `${status?.live_count ?? 0} of 3 generation models connected. Available models are used automatically.`}</p>
                <OpenComparePanel result={session.open_compare ?? null} onRun={() => run(() => call("ideas", { action: "compare_open" }))} running={busy("ideas:compare_open")} error={null} />
              </details>
            </Panel>
          )}
        </section>

        {(hand.length > 0 || chosen) && <StageNext from="play" label="Generate my ideas" note="Your what-if will guide the ideas. Generation starts when you continue." />}
      </div>
    </MotionConfig>
  );
}
