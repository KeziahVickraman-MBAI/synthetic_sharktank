"use client";
// The small wait while a direct AI chat answers: your question goes up as a navy bubble, and the
// plain chat replies in a lavender bubble with typing dots. Deliberately small (the two long waits
// have the big scenes). Keyframes are module constants; still under reduced motion.
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

const LINES = ["Reading your question…", "Typing the usual answer…", "No method, just the plain chat…", "Getting ready to place it on the map…"];
const DOT = { y: [0, -5, 0], opacity: [0.4, 1, 0.4] };
const DOT_T = (k: number) => ({ duration: 0.9, repeat: Infinity, delay: k * 0.15, ease: "easeInOut" as const });
const POP = { opacity: [0, 1], y: [8, 0], scale: [0.96, 1] };

export default function ChatTyping({ model }: { model: string }) {
  const reduce = useReducedMotion();
  const [line, setLine] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLine((n) => (n + 1) % LINES.length), 2200);
    return () => clearInterval(t);
  }, []);

  return (
    <div role="status" aria-live="polite" className="space-y-2 rounded-xl border-2 border-deck-ink bg-deck-cream p-3">
      <span className="sr-only">{model} is answering.</span>
      <div className="flex flex-col gap-2" aria-hidden>
        <motion.div className="self-end rounded-2xl rounded-br-sm bg-deck-ink px-3 py-1.5 text-xs text-white" animate={reduce ? undefined : POP} transition={{ duration: 0.3 }}>
          What product should I make?
        </motion.div>
        <motion.div className="deck-sticker flex items-center gap-2 self-start rounded-2xl rounded-bl-sm bg-deck-lavender px-3 py-2" animate={reduce ? undefined : POP} transition={{ duration: 0.3, delay: 0.35 }}>
          <span className="text-xs font-semibold text-deck-ink">◆ {model}</span>
          <span className="flex items-center gap-1">
            {[0, 1, 2].map((k) => (
              <motion.span key={k} className="size-1.5 rounded-full bg-deck-ink" animate={reduce ? undefined : DOT} transition={DOT_T(k)} />
            ))}
          </span>
        </motion.div>
      </div>
      <p className="font-hand text-lg leading-none text-deck-ink/80" aria-hidden>
        {LINES[line]}
      </p>
    </div>
  );
}
