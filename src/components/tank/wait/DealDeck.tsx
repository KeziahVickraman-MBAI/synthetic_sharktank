"use client";
// The wait while what-if cards are written: a deck shuffles, deals four cards face up, gathers and
// shuffles again until the cards arrive. Waiting screens are the one place motion loops (DESIGN.md §6).
// Under reduced motion the four cards sit still, face down.
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Sparkles } from "lucide-react";

const LINES = ["Shuffling the deck…", "Reading your brief…", "Bending one rule of your brief…", "Writing a card for your brief…", "Dealing four cards…"];
const FACES = ["What if…", "What if…", "What if…", "What if…"];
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
function DealLine() {
  const [line, setLine] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLine((n) => (n + 1) % LINES.length), 1800);
    return () => clearInterval(t);
  }, []);
  return (
    <motion.p key={line} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-sm text-violet-700" aria-hidden>
      {LINES[line]}
    </motion.p>
  );
}

function CardBack() {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden rounded-xl border-2 border-white bg-gradient-to-br from-violet-500 via-blue-600 to-cyan-500 shadow-lg [backface-visibility:hidden]">
      <div className="absolute inset-2 rounded-lg border border-white/40" />
      <span className="text-3xl font-black text-white/90">?</span>
    </div>
  );
}

function CardFace({ text }: { text: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-violet-300 bg-white p-2 text-center shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)]">
      <Sparkles className="size-5 text-violet-500" aria-hidden />
      <span className="text-xs font-semibold text-violet-700">{text}</span>
    </div>
  );
}

export default function DealDeck({ label = "Dealing your cards", detail }: { label?: string; detail?: string }) {
  const reduce = useReducedMotion();
  return (
    <div role="status" aria-live="polite" className="flex w-full flex-col items-center gap-4 py-4">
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
            <CardBack />
            <CardFace text={FACES[i]} />
          </motion.div>
        ))}
        {!reduce && SPARKS.map((sp, k) => (
          <motion.span key={`spark${k}`} className="absolute top-1/2 left-1/2 text-amber-400" animate={sp.move} transition={sp.timing}>
            ✦
          </motion.span>
        ))}
      </div>
      <div className="-mt-10 text-center sm:mt-0">
        <p className="text-[15px] font-medium text-foam">{label}</p>
        <DealLine />
        {detail && <p className="mt-1 text-sm text-mist">{detail}</p>}
      </div>
    </div>
  );
}
