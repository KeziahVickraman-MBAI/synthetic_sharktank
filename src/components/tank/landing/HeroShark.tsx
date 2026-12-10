"use client";
// One Shark in the landing hero line-up. On hover it jumps and twirls (sharkMotion.ts); a click (or
// Enter / Space) sets off its own burst: Sparks confetti, Bucks gold coins, Parks shopping bags and
// price tags (SharkBurst.tsx). Still under reduced motion: the burst then appears and fades in place.
import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { JUMP_TRANSITION, SHADOW_JUMP, SHARK_REST, SHARK_SETTLE, jumpTwirl } from "@/components/tank/sharkMotion";
import SharkBursts, { BURST_OF, makeBurst, type Burst } from "./SharkBurst";

const BURST_WORDS: Record<string, string> = { confetti: "confetti", coins: "gold coins", shop: "shopping bags and price tags" };

export default function HeroShark({ id, image, alt, name, role, raised }: { id: string; image: string; alt: string; name: string; role: string; raised?: boolean }) {
  const [on, setOn] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const art = useRef<HTMLDivElement>(null);
  const still = !!useReducedMotion();
  const swim = on && !still;
  const kind = BURST_OF[id] ?? "confetti";

  const celebrate = () => {
    const r = art.current?.getBoundingClientRect();
    if (!r) return;
    // Keep at most three bursts going at once, however fast the clicks come.
    setBursts((b) => [...b.slice(-2), makeBurst(kind, r.left + r.width / 2, r.top + r.height * 0.45)]);
  };
  const done = useCallback((key: number) => setBursts((b) => b.filter((x) => x.key !== key)), []);

  return (
    <figure className={`flex min-w-0 flex-1 flex-col items-center ${raised ? "pb-8" : ""}`} onPointerEnter={() => setOn(true)} onPointerLeave={() => setOn(false)}>
      <button
        type="button"
        onClick={celebrate}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        aria-label={`${name}, ${role}. Click for ${BURST_WORDS[kind]}`}
        title={`Click ${name}`}
        className="relative w-full max-w-[176px] cursor-pointer rounded-xl"
      >
        <motion.span
          aria-hidden
          className="absolute bottom-[2%] left-[22%] block h-[7%] w-[56%] rounded-[50%] bg-foam/15 blur-[3px]"
          initial={false}
          animate={swim ? SHADOW_JUMP : { scaleX: 1, opacity: 0 }}
          transition={swim ? JUMP_TRANSITION : SHARK_SETTLE}
        />
        <motion.div
          ref={art}
          className="relative"
          style={{ transformOrigin: "50% 100%", transformPerspective: 700 }}
          initial={false}
          animate={swim ? jumpTwirl(56) : SHARK_REST}
          transition={swim ? JUMP_TRANSITION : SHARK_SETTLE}
          whileTap={still ? undefined : { scale: 0.94 }}
        >
          <Image src={image} alt={alt} width={336} height={336} sizes="(min-width: 640px) 176px, 30vw" priority className="h-auto w-full" draggable={false} />
        </motion.div>
      </button>
      <figcaption className="mt-2 text-center">
        <span className="block font-semibold text-foam">{name}</span>
        <span className="block text-sm text-mist">{role}</span>
      </figcaption>
      <SharkBursts bursts={bursts} still={still} onDone={done} />
    </figure>
  );
}
