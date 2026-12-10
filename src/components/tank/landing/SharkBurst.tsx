"use client";
// A click on a Shark in the landing line-up sets off its own little burst:
//   Sparks (marketing)   confetti strips and stars in mixed colours
//   Bucks (money)        gold coins that flip as they fly
//   Parks (e-commerce)   shopping bags, price tags and parcels, like an order arriving
// The pieces are drawn in a fixed layer over the page (a portal), so they never widen the page.
// They are thrown up and out, fall under gravity and fade in about 1.5 s. Under reduced motion the
// pieces appear around the Shark and fade where they are.
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";

export type BurstKind = "confetti" | "coins" | "shop";

export const BURST_OF: Record<string, BurstKind> = { sparks: "confetti", bucks: "coins", parks: "shop" };

interface Piece {
  id: number;
  shape: string; // which drawing
  colour: string;
  dx: number; // where it lands, px from the start
  rise: number; // how high it is thrown, px
  fall: number; // how far it drops by the end, px
  spin: number; // degrees
  size: number; // px
  delay: number; // s
  duration: number; // s
}
export interface Burst {
  key: number;
  x: number; // viewport px, the Shark's middle
  y: number;
  kind: BurstKind;
  pieces: Piece[];
}

const CONFETTI = ["var(--color-cyan)", "var(--color-coral)", "var(--industry-1)", "var(--industry-2)", "var(--industry-3)", "var(--industry-4)", "#f5c542"];
const SHOP = ["var(--color-coral)", "var(--industry-1)", "var(--industry-2)", "var(--color-cyan)"];
const COUNT: Record<BurstKind, number> = { confetti: 34, coins: 18, shop: 16 };

let next = 1;
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** A new burst at a point on the screen. Randomness lives here (in the click), not in rendering. */
export function makeBurst(kind: BurstKind, x: number, y: number): Burst {
  const pieces: Piece[] = Array.from({ length: COUNT[kind] }, (_, k) => {
    const side = k % 2 ? 1 : -1;
    const base = {
      id: k,
      dx: side * between(20, kind === "confetti" ? 190 : 150),
      rise: between(80, kind === "coins" ? 200 : 170),
      fall: between(90, 220),
      spin: side * between(180, 720),
      delay: between(0, 0.12),
      duration: between(1.2, 1.7),
    };
    if (kind === "coins") return { ...base, shape: "coin", colour: "#f5c542", size: between(18, 28) };
    if (kind === "shop") return { ...base, shape: pick(["bag", "bag", "tag", "box"]), colour: pick(SHOP), size: between(26, 38), spin: side * between(40, 200) };
    return { ...base, shape: pick(["strip", "strip", "strip", "star"]), colour: pick(CONFETTI), size: between(8, 14) };
  });
  return { key: next++, x, y, kind, pieces };
}

function Drawing({ shape, colour, size }: { shape: string; colour: string; size: number }) {
  switch (shape) {
    case "coin":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="11" fill="#d99a0b" />
          <circle cx="12" cy="12" r="9" fill="#f5c542" />
          <circle cx="12" cy="12" r="7.2" fill="none" stroke="#e0a81a" strokeWidth="1" />
          <text x="12" y="16.2" textAnchor="middle" fontSize="11" fontWeight="700" fill="#a86f00" fontFamily="system-ui, sans-serif">
            $
          </text>
        </svg>
      );
    case "bag":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24">
          <path d="M8 8V6.5a4 4 0 0 1 8 0V8" fill="none" stroke={colour} strokeWidth="1.8" strokeLinecap="round" />
          <rect x="4" y="8" width="16" height="13" rx="2.5" fill={colour} />
          <circle cx="9" cy="11" r="1" fill="white" />
          <circle cx="15" cy="11" r="1" fill="white" />
        </svg>
      );
    case "tag":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24">
          <path d="M3 11.2V4.5A1.5 1.5 0 0 1 4.5 3h6.7a1.5 1.5 0 0 1 1 .44l8.4 8.4a1.5 1.5 0 0 1 0 2.12l-6.7 6.7a1.5 1.5 0 0 1-2.12 0l-8.4-8.4A1.5 1.5 0 0 1 3 11.2Z" fill={colour} />
          <circle cx="7.5" cy="7.5" r="1.5" fill="white" />
          <text x="13.4" y="15.6" textAnchor="middle" fontSize="8" fontWeight="700" fill="white" fontFamily="system-ui, sans-serif" transform="rotate(45 13.4 13.4)">
            $
          </text>
        </svg>
      );
    case "box":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24">
          <rect x="3" y="6" width="18" height="14" rx="1.5" fill="#c8a072" />
          <path d="M3 10h18" stroke="#a97f52" strokeWidth="1.2" />
          <rect x="10" y="6" width="4" height="14" fill="#e9d6b9" />
        </svg>
      );
    case "star":
      return (
        <svg width={size + 4} height={size + 4} viewBox="0 0 24 24">
          <path d="M12 2l2.6 6.6L21 9.3l-5 4.4 1.5 6.8L12 16.9 6.5 20.5 8 13.7 3 9.3l6.4-.7L12 2Z" fill={colour} />
        </svg>
      );
    default: // a confetti strip
      return <span className="block rounded-[1px]" style={{ width: size * 0.55, height: size * 1.4, background: colour }} />;
  }
}

function BurstLayer({ burst, still, onDone }: { burst: Burst; still: boolean; onDone: (key: number) => void }) {
  useEffect(() => {
    const t = window.setTimeout(() => onDone(burst.key), still ? 900 : 2000);
    return () => window.clearTimeout(t);
  }, [burst.key, still, onDone]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {burst.pieces.map((p) => {
        const flip = burst.kind === "coins" ? { rotateY: [0, 720] } : {};
        return (
          <motion.span
            key={p.id}
            className="absolute block"
            style={{ left: burst.x, top: burst.y, marginLeft: -p.size / 2, marginTop: -p.size / 2, transformPerspective: 400 }}
            initial={still ? { x: p.dx * 0.35, y: -p.rise * 0.35, opacity: 0, scale: 0.6 } : { x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
            animate={
              still
                ? { opacity: [0, 1, 0], scale: 1 }
                : { x: [0, p.dx * 0.6, p.dx], y: [0, -p.rise, p.fall * 0.7], opacity: [0, 1, 1, 0], scale: [0.4, 1, 1, 0.9], rotate: [0, p.spin * 0.6, p.spin], ...flip }
            }
            transition={
              still
                ? { duration: 0.8, ease: "easeOut" }
                : { duration: p.duration, delay: p.delay, ease: "easeOut", times: [0, 0.35, 1], opacity: { duration: p.duration, delay: p.delay, times: [0, 0.08, 0.7, 1] }, scale: { duration: p.duration, delay: p.delay, times: [0, 0.15, 0.8, 1] } }
            }
          >
            <Drawing shape={p.shape} colour={p.colour} size={p.size} />
          </motion.span>
        );
      })}
    </div>
  );
}

/** Every live burst, drawn over the page. */
export default function SharkBursts({ bursts, still, onDone }: { bursts: Burst[]; still: boolean; onDone: (key: number) => void }) {
  // Bursts only exist after a click, so this never renders on the server.
  if (!bursts.length || typeof document === "undefined") return null;
  const host = document.body;
  return createPortal(
    <>
      {bursts.map((b) => (
        <BurstLayer key={b.key} burst={b} still={still} onDone={onDone} />
      ))}
    </>,
    host,
  );
}
