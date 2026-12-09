"use client";
// A Shark's picture on a quiet tile, and the picture with the name and role beside it.
// The one place Shark images are placed: use these on every screen that shows a Shark.
//
// Hover: while the pointer is over the picture, or over anything around it marked `dt-shark-host`
// (a card, a badge), the Shark jumps and twirls (sharkMotion.ts), with a ripple under it; Snarks'
// fin rises and sways. Driven by pointer events and motion (JavaScript), not by CSS :hover, so it
// does not depend on the browser's hover styles. Still under reduced motion (the tile only tints).
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { tankShark } from "../../../config/tank/sharks";
import { cn } from "@/lib/utils";
import { EASE } from "@/components/ui/motion";
import { JUMP_TRANSITION, SHARK_REST, jumpTwirl } from "./sharkMotion";
import { FinMark } from "./Fin";

/** True while the pointer (or keyboard focus) is on the element or its nearest `.dt-shark-host`. */
function useSharkHover() {
  const ref = useRef<HTMLSpanElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const host = (el.closest(".dt-shark-host") as HTMLElement | null) ?? el;
    const enter = () => setOn(true);
    const leave = () => setOn(false);
    const blur = (e: FocusEvent) => {
      if (!host.contains(e.relatedTarget as Node | null)) setOn(false);
    };
    host.addEventListener("pointerenter", enter);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("focusin", enter);
    host.addEventListener("focusout", blur);
    return () => {
      host.removeEventListener("pointerenter", enter);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("focusin", enter);
      host.removeEventListener("focusout", blur);
    };
  }, []);
  return { ref, on };
}

const REST = { y: 0, x: 0, rotate: 0, scale: 1 };
const SETTLE = { duration: 0.3, ease: EASE };

export function SharkPortrait({ id, size = 64, className }: { id: string; size?: number; className?: string }) {
  const sh = tankShark(id);
  const { ref, on } = useSharkHover();
  const still = useReducedMotion();
  const swim = on && !still;
  const lift = Math.round(size * 0.18);
  return (
    <span
      ref={ref}
      data-active={on ? "" : undefined}
      className={cn("dt-shark grid shrink-0 place-items-center rounded-xl bg-ocean", className)}
      style={{ width: size, height: size }}
    >
      <motion.span
        aria-hidden
        className="dt-shark-ripple"
        initial={false}
        animate={swim ? { scale: [0.3, 1.6], opacity: [0.9, 0] } : { scale: 0.3, opacity: 0 }}
        transition={swim ? { duration: 1.15, ease: "easeOut", repeat: Infinity, repeatDelay: 0.3 } : SETTLE}
      />
      {sh.image ? (
        <motion.span
          className="dt-shark-img block"
          initial={false}
          animate={swim ? jumpTwirl(lift) : SHARK_REST}
          transition={swim ? JUMP_TRANSITION : SETTLE}
          style={{ width: size * 0.86, height: size * 0.86, transformOrigin: "50% 100%", transformPerspective: 500 }}
        >
          <Image src={sh.image} alt={sh.alt} width={size} height={size} sizes={`${size}px`} className="size-full object-contain" draggable={false} />
        </motion.span>
      ) : (
        <span role="img" aria-label={sh.alt} className="grid place-items-center">
          <motion.span
            style={{ width: size * 0.5, height: size * 0.5 }}
            className={cn("dt-shark-fin block", sh.contrarian ? "text-coral" : "text-mist")}
            initial={false}
            animate={swim ? { y: [lift * 1.4, 0], x: [0, -lift * 0.6, lift * 0.6, 0], rotate: [0, -9, 9, 0] } : REST}
            transition={
              swim
                ? { y: { duration: 0.45, ease: EASE }, x: { duration: 1.3, ease: "easeInOut", repeat: Infinity }, rotate: { duration: 1.3, ease: "easeInOut", repeat: Infinity } }
                : SETTLE
            }
          >
            <FinMark className="size-full" />
          </motion.span>
        </span>
      )}
    </span>
  );
}

/** Picture, name and role in a row. `focus` adds the one-line description of what the Shark looks at. */
export function SharkBadge({ id, size = 56, focus = false, className }: { id: string; size?: number; focus?: boolean; className?: string }) {
  const sh = tankShark(id);
  return (
    <div className={cn("dt-shark-host flex items-center gap-3", className)}>
      <SharkPortrait id={id} size={size} />
      <div className="min-w-0">
        <div className="leading-tight font-semibold text-foam">{sh.name}</div>
        <div className={cn("text-sm", sh.contrarian ? "text-coral" : "text-mist")}>{sh.role}</div>
        {focus && <div className="mt-1 text-sm text-mist">{sh.focus}</div>}
      </div>
    </div>
  );
}
