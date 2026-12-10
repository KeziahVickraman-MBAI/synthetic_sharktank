// The Sharks' hover move, shared by the landing line-up and every Shark tile: a crouch, a jump with a full
// twirl in the air, and a squash on landing. Repeats while the pointer stays; settles when it leaves.
import type { Transition } from "motion/react";
import { EASE } from "@/components/ui/motion";

const TIMES = [0, 0.14, 0.48, 0.74, 0.88, 1];

/** Keyframes for a jump of `lift` pixels with one full turn. */
export function jumpTwirl(lift: number) {
  return {
    y: [0, lift * 0.08, -lift, -lift * 0.55, 0, 0],
    rotateY: [0, 0, 200, 360, 360, 360],
    scaleX: [1, 1.08, 0.96, 1, 1.07, 1],
    scaleY: [1, 0.88, 1.06, 1, 0.92, 1],
  };
}

/** The shadow under a jumping Shark: shrinks and fades at the top of the jump. */
export const SHADOW_JUMP = { scaleX: [1, 1.08, 0.55, 0.75, 1.1, 1], opacity: [0.5, 0.6, 0.2, 0.3, 0.6, 0.5] };

export const JUMP_TRANSITION: Transition = { duration: 1.15, times: TIMES, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.3 };

export const SHARK_REST = { y: 0, x: 0, rotate: 0, rotateY: 0, scale: 1, scaleX: 1, scaleY: 1 };
export const SHARK_SETTLE: Transition = { duration: 0.35, ease: EASE };
