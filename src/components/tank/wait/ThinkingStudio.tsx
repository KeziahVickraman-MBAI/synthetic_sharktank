"use client";
// The wait while ideas are made: a little lightbulb climbs out of "the obvious answer" box, idea sparks
// fly off to the right (further from the obvious), and the frameworks the engine really applies to
// every idea float around and light up one by one. Only frameworks that are in the engine are shown
// (prompts/tank_area_ideas, config/tank/triz.ts, antialgorithm.ts, design-methods.ts).
// Waiting screens are the one place motion loops (DESIGN.md §6). Reduced motion: a still scene.
import { memo, useEffect, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";

export interface Framework {
  tag: string;
  doing: string;
  color: string;
}

/** What every board idea goes through, in the engine's own order. */
export const IDEA_FRAMEWORKS: readonly Framework[] = [
  { tag: "Forced analogy", doing: "Borrowing the logic of a far-away field", color: "bg-amber-100 text-amber-800 border-amber-300" },
  { tag: "Antialgorithm", doing: "Steering away from what any AI would say", color: "bg-rose-100 text-rose-800 border-rose-300" },
  { tag: "TRIZ · 40 principles", doing: "Finding the contradiction and resolving it", color: "bg-violet-100 text-violet-800 border-violet-300" },
  { tag: "Ten Types of Innovation", doing: "Choosing where the new part lies", color: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  { tag: "101 Design Methods", doing: "Crossing forms and signals (Morphological Synthesis)", color: "bg-sky-100 text-sky-800 border-sky-300" },
  { tag: "Concept Metaphors", doing: "Handing each idea an everyday object to think with", color: "bg-orange-100 text-orange-800 border-orange-300" },
  { tag: "User Journey Map", doing: "Moving the moment of use away from the obvious one", color: "bg-teal-100 text-teal-800 border-teal-300" },
  { tag: "Competitors Map", doing: "Naming the real rival each idea sits next to", color: "bg-slate-100 text-slate-800 border-slate-300" },
  { tag: "Novelty check", doing: "Measuring the distance from the obvious answers", color: "bg-blue-100 text-blue-800 border-blue-300" },
];

/** Two candidates per idea are only written on a live run. */
const TWO_CANDIDATES: Framework = { tag: "Two candidates", doing: "Writing two versions and keeping the bolder one", color: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300" };

// Where the chips sit: down both sides and across the top and bottom middle, so the box stays free.
// "l"/"r" anchor to the left or right edge (in %), "c" centres the chip; "t" is the top (in %).
type Spot = { l?: number; r?: number; c?: true; t: number };
const SPOTS: Spot[] = [
  { l: 3, t: 6 }, { r: 3, t: 6 }, { l: 3, t: 30 }, { r: 3, t: 30 }, { l: 3, t: 54 }, { r: 3, t: 54 },
  { l: 3, t: 80 }, { r: 3, t: 80 }, { c: true, t: 4 }, { c: true, t: 86 },
];

const place = (s: Spot): CSSProperties =>
  s.c ? { left: 0, right: 0, top: `${s.t}%`, display: "flex", justifyContent: "center" } : { top: `${s.t}%`, ...(s.l !== undefined ? { left: `${s.l}%` } : { right: `${s.r}%` }) };

// All keyframes are built once, so the ticker's re-render never restarts a loop.
const GLOW = { r: [18, 24, 18] };
const GLOW_T = { duration: 1.4, repeat: Infinity };
const BLINK = { scaleY: [1, 1, 0.1, 1] };
const BLINK_T = { duration: 3, repeat: Infinity, times: [0, 0.9, 0.95, 1] };
const HOP = { x: [0, 0, 70, 70, -70, -70, 0, 0], y: [20, -34, -20, -20, -20, -20, -34, 20], rotate: [0, -10, 12, 0, -12, 0, 8, 0] };
const HOP_T = { duration: 6, times: [0, 0.12, 0.3, 0.45, 0.62, 0.76, 0.9, 1], repeat: Infinity, ease: "easeInOut" as const };
const OUT = { y: -30 };
const NO_TIME = { duration: 0 };
const SPARKS = Array.from({ length: 9 }, (_, k) => ({
  dot: k % 3 === 0 ? "bg-amber-400" : "bg-blue-600",
  move: { x: [0, 90 + (k % 4) * 45], y: [0, (k - 4) * 22], opacity: [0, 1, 0], scale: [0.3, 1.1, 0.5] },
  timing: { duration: 2.2, repeat: Infinity, delay: k * 0.35, ease: "easeOut" as const },
}));
const FLOATS = Array.from({ length: SPOTS.length }, (_, i) => ({
  move: { y: [0, -7, 0, 5, 0], x: [0, 4, 0, -4, 0] },
  timing: { y: { duration: 4 + (i % 3), repeat: Infinity }, x: { duration: 5 + (i % 4), repeat: Infinity } },
}));

function Bulb({ reduce }: { reduce: boolean }) {
  return (
    <svg viewBox="0 0 48 60" className="h-14 w-12 drop-shadow" aria-hidden>
      <motion.circle cx="24" cy="22" r="22" className="fill-amber-200/60" animate={reduce ? undefined : GLOW} transition={GLOW_T} />
      <circle cx="24" cy="22" r="16" className="fill-amber-300 stroke-amber-500" strokeWidth="2" />
      <rect x="17" y="37" width="14" height="10" rx="3" className="fill-slate-400" />
      <rect x="19" y="47" width="10" height="4" rx="2" className="fill-slate-500" />
      <motion.g animate={reduce ? undefined : BLINK} transition={BLINK_T} style={{ originY: "20px" }}>
        <circle cx="19" cy="20" r="2.2" className="fill-slate-800" />
        <circle cx="29" cy="20" r="2.2" className="fill-slate-800" />
      </motion.g>
      <path d="M18 27 Q24 32 30 27" className="fill-none stroke-slate-800" strokeWidth="2" strokeLinecap="round" />
      <circle cx="15" cy="25" r="2" className="fill-rose-300" />
      <circle cx="33" cy="25" r="2" className="fill-rose-300" />
    </svg>
  );
}

/** The box, the hopping bulb and the sparks: no props that change, so it never re-renders mid-loop. */
const BoxAndBulb = memo(function BoxAndBulb({ reduce }: { reduce: boolean }) {
  return (
    <>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative grid h-20 w-24 place-items-end rounded-lg border-2 border-dashed border-slate-400 bg-white/70">
          <span className="w-full pb-1 text-center text-[10px] font-medium text-slate-500">the obvious answer</span>
          {/* the bulb hops out of the box, looks around, and climbs back in */}
          <motion.div className="absolute -top-8 left-1/2 -ml-6" animate={reduce ? OUT : HOP} transition={reduce ? NO_TIME : HOP_T}>
            <Bulb reduce={reduce} />
          </motion.div>
        </div>
      </div>
      {/* idea sparks fly out of the box, mostly to the right: further from the obvious */}
      {!reduce && SPARKS.map((sp, k) => <motion.span key={k} className={`absolute top-1/2 left-1/2 size-2.5 rounded-full ${sp.dot}`} animate={sp.move} transition={sp.timing} />)}
    </>
  );
});

export default function ThinkingStudio({ label, detail, live = false, compact = false }: { label: string; detail?: string; live?: boolean; compact?: boolean }) {
  const reduce = !!useReducedMotion();
  const list = live ? [...IDEA_FRAMEWORKS.slice(0, 8), TWO_CANDIDATES, IDEA_FRAMEWORKS[8]] : IDEA_FRAMEWORKS;
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((n) => n + 1), 2200);
    return () => clearInterval(t);
  }, []);
  const active = step % list.length;
  const done = Math.min(step, list.length);

  return (
    <div role="status" aria-live="polite" className="w-full space-y-4">
      <span className="sr-only">{label}. {detail}</span>
      <div aria-hidden className={`relative w-full overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-sky-50 via-white to-violet-50 ${compact ? "h-56" : "h-80"}`}>
        {/* faint grid, like a whiteboard */}
        <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(circle,#cbd5e1_1px,transparent_1px)] [background-size:22px_22px]" />

        {/* the frameworks, floating; the one at work lights up */}
        {list.map((f, i) => {
          const on = i === active;
          return (
            <div key={f.tag} className={`pointer-events-none absolute ${i >= 6 ? "hidden sm:flex" : ""} ${compact && i % 2 ? "hidden sm:flex" : ""}`} style={place(SPOTS[i % SPOTS.length])}>
              <motion.span className="block" animate={reduce ? undefined : FLOATS[i % FLOATS.length].move} transition={FLOATS[i % FLOATS.length].timing}>
                <span className={`block rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shadow-sm transition-all duration-300 sm:text-xs ${f.color} ${on ? "scale-115 opacity-100 ring-2 ring-violet-400/60" : "opacity-75"}`}>
                  {i < done && "✓ "}
                  {f.tag}
                </span>
              </motion.span>
            </div>
          );
        })}

        <BoxAndBulb reduce={reduce} />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[15px] font-medium text-foam">{label}</p>
          <motion.p key={active} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-0.5 text-sm text-violet-700" aria-hidden>
            {list[active].tag}: {list[active].doing}…
          </motion.p>
          {detail && <p className="mt-1 text-sm text-mist">{detail}</p>}
        </div>
      </div>
    </div>
  );
}
