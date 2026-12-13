"use client";
// The wild card: three eccentric personas who each look at the brief their own way. Optional.
import { useState } from "react";
import { motion } from "motion/react";
import { Check, Drama } from "lucide-react";
import { WILDCARD_SIZE, demoWildcardsLeft, hands } from "@/lib/tank/playDeck";
import type { Persona } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { rise, stagger } from "@/components/ui/motion";
import { Ping } from "@/components/ui/sonar";
import DealDeck, { DEMO_DEAL_MS } from "../wait/DealDeck";
import { useTank } from "../TankProvider";

function PersonaFace({ persona, chosen }: { persona: Persona; chosen: boolean }) {
  return (
    <>
      <span className="dt-label block">{persona.world}</span>
      <span className="mt-3 block text-xl leading-tight font-semibold text-foam">{persona.name}</span>
      <span className="mt-4 block text-xs font-medium text-mist">How they see your brief</span>
      <span className="mt-1 block flex-1 text-[15px] break-words text-mist-hi">{persona.lens}</span>
      <span className="mt-5 flex min-h-5 items-center gap-1.5 text-sm font-semibold text-foam">
        {chosen && (
          <>
            <Check className="size-4" aria-hidden />
            Your persona
          </>
        )}
      </span>
    </>
  );
}

const WILD_LINES = ["Shuffling the strangers…", "Reading your brief…", "Looking for an unlikely point of view…", "Dealing three characters…"];
const SHELL = "flex h-full w-full flex-col rounded-xl border bg-navy p-6 text-left";

export function StaticPersonaCard({ persona }: { persona: Persona }) {
  return (
    <div className={cn(SHELL, "h-auto border-foam ring-1 ring-foam")}>
      <PersonaFace persona={persona} chosen />
    </div>
  );
}

export default function WildCard() {
  const { session, call, act, busy } = useTank();
  const [error, setError] = useState<string | null>(null);
  // The example run answers instantly; hold the animation so it can be seen, as the what-if deal does.
  const [holding, setHolding] = useState(false);
  const chosen = session.brief?.persona ?? null;
  const sets = hands(session.play.personas, WILDCARD_SIZE);
  const latest = sets.at(-1) ?? [];
  const earlier = sets.slice(0, -1).flat();
  const drawing = busy("play:wildcard") || holding;
  const choosing = busy("choose_persona");
  const noneLeft = session.mode === "demo" && demoWildcardsLeft(session) === 0;

  const run = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const draw = () =>
    run(async () => {
      if (session.mode !== "demo") return call("play", { action: "wildcard" }, { quiet: true });
      setHolding(true);
      try {
        await Promise.all([call("play", { action: "wildcard" }, { quiet: true }), new Promise((r) => setTimeout(r, DEMO_DEAL_MS))]);
      } finally {
        setHolding(false);
      }
    });
  const pick = (persona: Persona | null) => run(() => act("choose_persona", { persona }, { quiet: true }));

  const card = (p: Persona) => (
    <button
      type="button"
      aria-pressed={chosen?.id === p.id}
      disabled={choosing}
      onClick={() => pick(p)}
      className={cn(
        SHELL,
        "transition duration-200 ease-out hover:border-line-strong disabled:cursor-wait",
        chosen?.id === p.id ? "border-foam ring-1 ring-foam hover:border-foam" : "border-line",
        chosen && chosen.id !== p.id && "opacity-60 hover:opacity-100 focus-visible:opacity-100",
      )}
    >
      <PersonaFace persona={p} chosen={chosen?.id === p.id} />
    </button>
  );

  return (
    <section aria-labelledby="wild-title" className="space-y-4">
      <div className="dt-prose">
        <h2 id="wild-title" className="text-xl">
          The wild card: hand your brief to a stranger
        </h2>
        <p className="mt-1 text-mist-hi">Three unlikely characters each look at your brief their own way. Pick one and the models design as that character would.</p>
      </div>

      {drawing ? (
        <DealDeck label="Finding three strangers" lines={WILD_LINES} detail={session.mode === "live" ? "A model is inventing them for your brief. This can take a minute." : "Picking three strangers for your brief."} />
      ) : latest.length === 0 ? (
        <Button variant="outline" size="lg" onClick={draw}>
          <Drama aria-hidden />
          Wild card
        </Button>
      ) : (
        <>
          <motion.ul key={sets.length} variants={stagger} initial="hidden" animate="show" className="workspace-stack grid gap-4 md:grid-cols-3">
            {latest.map((p) => (
              <motion.li key={p.id} variants={rise}>
                {card(p)}
              </motion.li>
            ))}
          </motion.ul>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" disabled={drawing || noneLeft} onClick={draw}>
              {drawing ? <Ping /> : <Drama aria-hidden />}
              {drawing ? "Finding three strangers" : "Another three"}
            </Button>
            <Button variant="ghost" aria-pressed={!chosen} disabled={choosing || !chosen} onClick={() => pick(null)}>
              No persona
            </Button>
            <p className="text-sm text-mist" aria-live="polite">
              {chosen ? `Saved in your brief: ${chosen.name}.` : "No persona chosen."}
              {noneLeft && " You have met everyone in the deck."}
            </p>
          </div>
          {earlier.length > 0 && (
            <details>
              <summary className="inline-flex min-h-11 items-center text-[15px] font-medium text-mist-hi hover:text-foam">Earlier personas ({earlier.length})</summary>
              <ul className="workspace-stack mt-4 grid gap-4 md:grid-cols-3">
                {earlier.map((p) => (
                  <li key={p.id}>{card(p)}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
    </section>
  );
}
