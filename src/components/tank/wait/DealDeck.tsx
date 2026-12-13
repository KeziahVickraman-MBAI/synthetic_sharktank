"use client";
// The wait while what-if cards are written, in the slide deck's look: pastel sticker cards shuffle, deal
// four face up, gather and shuffle again until the cards arrive; Parks deals, Snarks lurks in the water. Waiting screens are the one place motion loops (DESIGN.md §6).
// Under reduced motion the four cards sit still, face down.
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Fin, Mascot, Water } from "./Water";

const LINES = ["Shuffling the deck…", "Reading your brief…", "Bending one rule of your brief…", "Writing a card for your brief…", "Dealing four cards…"];
/** How long the example run shows the animation (it has no model to wait for). */
export const DEMO_DEAL_MS = 5000;
const FACES = ["What if…", "What if…", "What if…", "What if…"];
// The deck's pastels, one per card back.
const BACKS = ["bg-deck-mint", "bg-deck-sky", "bg-deck-lavender", "bg-deck-pink"];
const SPOTS = [-168, -56, 56, 168];
const CYCLE = 3.6;

// Built once, so a re-render never restarts the loop: shuffle, deal face up, gather.
const CARD_MOVES = SPOTS.map((x, i) => {
  const s = i % 2 ? 1 : -1;
  return {
    still: { x },
    loop: {
      x: [0, s * 44, -s * 44, s * 30, 0, x, x, x, 0],
      y: [-i * 2, -10, 8, -6, -i * 2, 0, 0, 0, -i * 2],
      rotate: [0, s * 10, -s * 10, s * 6, 0, (i - 1.5) * 5, 0, 0, 0],
      rotateY: [0, 0, 0, 0, 0, 0, 180, 180, 0],
    },
    timing: { duration: CYCLE, times: [0, 0.1, 0.2, 0.3, 0.4, 0.55, 0.68, 0.88, 1], ease: "easeInOut" as const, repeat: Infinity, delay: i * 0.05 },
  };
});
const NO_TIME = { duration: 0 };
const SPARKS = [0, 1, 2, 3, 4].map((k) => ({
  move: { x: [0, (k - 2) * 60], y: [0, -70 - (k % 2) * 20], opacity: [0, 1, 0], scale: [0.4, 1.2, 0.6], rotate: [0, 180] },
  timing: { duration: 1.6, repeat: Infinity, delay: k * 0.3, ease: "easeOut" as const },
}));

/** The changing line under the deck; its own state, so the deck does not re-render. */
function DealLine({ lines = LINES }: { lines?: string[] }) {
  const [line, setLine] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLine((n) => (n + 1) % lines.length), 1800);
    return () => clearInterval(t);
  }, [lines.length]);
  return (
    <motion.p key={line} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-1 font-hand text-xl text-deck-ink/80" aria-hidden>
      {lines[line]}
    </motion.p>
  );
}

function CardBack({ tone }: { tone: string }) {
  return (
    <div className={`deck-sticker absolute inset-0 grid place-items-center overflow-hidden rounded-xl ${tone} [backface-visibility:hidden]`}>
      <div className="absolute inset-2 rounded-lg border-2 border-dashed border-deck-ink/30" />
      <Fin className="h-8 w-11" />
    </div>
  );
}

function CardFace({ text }: { text: string }) {
  return (
    <div className="deck-sticker absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl bg-deck-cream p-2 text-center [backface-visibility:hidden] [transform:rotateY(180deg)]">
      <span className="font-hand text-2xl leading-none text-deck-ink">{text}</span>
      <span className="text-[10px] font-semibold tracking-wider text-deck-ink/60 uppercase">for your brief</span>
    </div>
  );
}

export default function DealDeck({ label = "Dealing your cards", detail, lines }: { label?: string; detail?: string; lines?: string[] }) {
  const reduce = useReducedMotion();
  return (
    <div role="status" aria-live="polite" className="relative flex w-full flex-col items-center gap-4 overflow-hidden rounded-2xl border-2 border-deck-ink bg-deck-cream px-4 pt-6 pb-16">
      <span className="sr-only">{label}. {detail}</span>
      <div className="relative h-40 w-full max-w-[460px] origin-top scale-[0.7] sm:scale-100 [perspective:900px]" aria-hidden>
        {CARD_MOVES.map((m, i) => (
          <motion.div
            key={i}
            className="absolute top-2 left-1/2 -ml-11 h-32 w-22 [transform-style:preserve-3d]"
            style={{ zIndex: 4 - i }}
            animate={reduce ? m.still : m.loop}
            transition={reduce ? NO_TIME : m.timing}
          >
            <CardBack tone={BACKS[i]} />
            <CardFace text={FACES[i]} />
          </motion.div>
        ))}
        {!reduce && SPARKS.map((sp, k) => (
          <motion.span key={`spark${k}`} className="absolute top-1/2 left-1/2 text-deck-butter" animate={sp.move} transition={sp.timing}>
            ✦
          </motion.span>
        ))}
      </div>
      <Mascot who="parks" size={84} className="absolute bottom-9 left-3 z-10 hidden sm:block" />
      <div className="-mt-10 text-center sm:mt-0">
        <p className="font-deck text-2xl font-semibold text-deck-ink">{label}</p>
        <DealLine lines={lines} />
        {detail && <p className="mt-1 text-sm text-deck-ink/70">{detail}</p>}
      </div>
      <Water />
    </div>
  );
}
