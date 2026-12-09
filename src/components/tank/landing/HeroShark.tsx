"use client";
// One Shark in the landing hero line-up. On hover it jumps and twirls (sharkMotion.ts); still under reduced motion.
import Image from "next/image";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { JUMP_TRANSITION, SHADOW_JUMP, SHARK_REST, SHARK_SETTLE, jumpTwirl } from "@/components/tank/sharkMotion";

export default function HeroShark({ image, alt, name, role, raised }: { image: string; alt: string; name: string; role: string; raised?: boolean }) {
  const [on, setOn] = useState(false);
  const still = useReducedMotion();
  const swim = on && !still;
  return (
    <figure
      className={`flex min-w-0 flex-1 cursor-default flex-col items-center ${raised ? "pb-8" : ""}`}
      onPointerEnter={() => setOn(true)}
      onPointerLeave={() => setOn(false)}
    >
      <div className="relative w-full max-w-[176px]">
        <motion.span
          aria-hidden
          className="absolute bottom-[2%] left-[22%] block h-[7%] w-[56%] rounded-[50%] bg-foam/15 blur-[3px]"
          initial={false}
          animate={swim ? SHADOW_JUMP : { scaleX: 1, opacity: 0 }}
          transition={swim ? JUMP_TRANSITION : SHARK_SETTLE}
        />
        <motion.div
          className="relative"
          style={{ transformOrigin: "50% 100%", transformPerspective: 700 }}
          initial={false}
          animate={swim ? jumpTwirl(56) : SHARK_REST}
          transition={swim ? JUMP_TRANSITION : SHARK_SETTLE}
        >
          <Image src={image} alt={alt} width={336} height={336} sizes="(min-width: 640px) 176px, 30vw" priority className="h-auto w-full" draggable={false} />
        </motion.div>
      </div>
      <figcaption className="mt-2 text-center">
        <span className="block font-semibold text-foam">{name}</span>
        <span className="block text-sm text-mist">{role}</span>
      </figcaption>
    </figure>
  );
}
