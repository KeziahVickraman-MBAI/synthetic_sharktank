// Shared motion presets (DESIGN.md section 6): 200-400ms, ease-out, no bouncing.
import type { Transition, Variants } from "motion/react";

/** Ease-out with no overshoot. */
export const EASE = [0.16, 1, 0.3, 1] as const;
export const FAST: Transition = { duration: 0.2, ease: EASE };
export const BASE: Transition = { duration: 0.3, ease: EASE };
export const SLOW: Transition = { duration: 0.4, ease: EASE };

/** Idea cards drift gently upwards when they appear. */
export const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: SLOW },
  exit: { opacity: 0, y: -8, transition: FAST },
};

/** Sharks slide in from the side when judging. Pass custom={-1} for the left, 1 for the right. */
export const slideIn: Variants = {
  hidden: (side: number = 1) => ({ opacity: 0, x: 48 * side }),
  show: { opacity: 1, x: 0, transition: SLOW },
};

/** Branches grow like kelp: use on an SVG <motion.path>. */
export const grow: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  show: { pathLength: 1, opacity: 1, transition: SLOW },
};

/** Stagger children by 60ms. */
export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
