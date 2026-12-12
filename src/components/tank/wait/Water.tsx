"use client";
// The slide deck's water line: a navy wave across the bottom of a waiting scene, with Snarks's coral
// fin gliding along it ("Snarks is lurking"), and a bobbing Shark mascot for the long waits.
// Keyframes are module constants, so a parent re-render never restarts them.
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";

const WAVE = "M0 14 Q 25 0 50 14 T 100 14 T 150 14 T 200 14 T 250 14 T 300 14 T 350 14 T 400 14 T 450 14 T 500 14 T 550 14 T 600 14 T 650 14 T 700 14 T 750 14 T 800 14 T 850 14 T 900 14 T 950 14 T 1000 14 T 1050 14 T 1100 14 T 1150 14 T 1200 14";
const GLIDE = { left: ["-12%", "104%"], y: [0, -3, 0, -3, 0] };
const GLIDE_T = { left: { duration: 11, repeat: Infinity, ease: "linear" as const }, y: { duration: 2.4, repeat: Infinity } };
const BOB = { y: [0, -8, 0], rotate: [-2, 2, -2] };
const BOB_T = { duration: 2.6, repeat: Infinity, ease: "easeInOut" as const };

/** Snarks's fin, as on the title slide: coral with a navy outline. */
export function Fin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 44" className={className} aria-hidden>
      <path d="M6 40 C 22 34, 34 14, 50 4 C 46 18, 48 30, 58 40 Z" fill="var(--color-deck-coral)" stroke="var(--color-deck-ink)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M0 41 Q 10 37 20 41 T 40 41 T 64 41" fill="none" stroke="var(--color-deck-ink)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** The wave and the gliding fin, pinned to the bottom of a relative parent. */
export function Water({ lurking = true }: { lurking?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12" aria-hidden>
      <div className="absolute inset-x-0 top-3 bottom-0 bg-deck-water" />
      <svg viewBox="0 0 1200 28" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-7 w-full">
        <path d={`${WAVE} V28 H0 Z`} fill="var(--color-deck-water)" />
        <path d={WAVE} fill="none" stroke="var(--color-deck-ink)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {lurking && (
        <motion.div className="absolute -top-6 flex items-end gap-1" style={{ left: reduce ? "70%" : undefined }} animate={reduce ? undefined : GLIDE} transition={GLIDE_T}>
          <Fin className="h-8 w-11" />
          <span className="font-hand text-sm text-deck-ink">← Snarks is lurking</span>
        </motion.div>
      )}
    </div>
  );
}

const MASCOTS = {
  parks: { src: "/sharks/mei-lin-v1.png", name: "Parks" },
  bucks: { src: "/sharks/arjun-v1.png", name: "Bucks" },
  sparks: { src: "/sharks/sofia-v1.png", name: "Sparks" },
} as const;

/** A Shark mascot that bobs gently (still under reduced motion). Decorative: the scene has its own text. */
export function Mascot({ who, size = 72, delay = 0, className }: { who: keyof typeof MASCOTS; size?: number; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} animate={reduce ? undefined : BOB} transition={{ ...BOB_T, delay }} aria-hidden>
      <Image src={MASCOTS[who].src} alt="" width={size} height={size} className="drop-shadow-md select-none" draggable={false} />
    </motion.div>
  );
}
