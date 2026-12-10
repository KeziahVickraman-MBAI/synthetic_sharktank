"use client";
// Stage 5 while the Sharks are judging: the four Sharks swim in a tank, and a running feed says
// what each one is checking on the ideas in front of it. The feed is built from each Shark's
// judging focus (config/tank/sharks.ts) and the option names, not from the model's reply, and it
// says so; the real moments (a Shark handing in its verdict, the recommendation being written) come
// from the session's events as they happen. No model calls. Under reduced motion the Sharks stay
// still and the feed still updates.
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { TANK_SHARKS, tankShark, type TankSharkId } from "../../../../config/tank/sharks";
import type { Idea, TankSession } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Ping } from "@/components/ui/sonar";
import { FinMark } from "@/components/tank/Fin";

type Option = { name: string; novelty: number | null };

/** What each Shark checks, phrased about one option. From the Shark's focus in config/tank/sharks.ts. */
const CHECKS: Record<TankSharkId, ((o: Option, control: string | null) => string)[]> = {
  parks: [
    (o) => `Can a shopper say what ${o.name} does in one sentence?`,
    (o) => `Would a busy shopper pick ${o.name} off the shelf at its price?`,
    (o) => `Does ${o.name} fix a problem people feel today?`,
    (o) => `Would anyone want to give ${o.name} back?`,
  ],
  bucks: [
    (o) => `What does one ${o.name} cost to make and ship?`,
    (o) => `When does the cash come back on ${o.name}?`,
    (o) => `Is the price of ${o.name} one people already pay?`,
    (o) => `Could the seller hit the targets for ${o.name}?`,
  ],
  sparks: [
    (o) => `Who is ${o.name} for, in a sentence?`,
    (o) => `Would someone tell a friend about ${o.name}?`,
    (o) => `Is there a story behind ${o.name} a buyer would repeat?`,
    (o) => `Can the claims about ${o.name} be proved?`,
  ],
  snarks: [
    (o) => `Does ${o.name} really do what the pitch says?`,
    (o) => (o.novelty !== null ? `${o.name} scores ${o.novelty} for novelty. Is it one more of the same?` : `Is ${o.name} one more of the same?`),
    (o, control) => (control && control !== o.name ? `How far is ${o.name} from the obvious answer, ${control}?` : `How far is ${o.name} from the obvious answer?`),
    (o) => `What breaks first on ${o.name}?`,
  ],
};

type Line = { key: number; at: number; shark: TankSharkId | null; text: string; real: boolean };

const TICK_MS = 2400;
const FEED_LINES = 7;
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** One Shark swimming its lane: across the tank and back, turning at each end, bobbing as it goes. */
function Swimmer({ id, lane, done, still }: { id: TankSharkId; lane: number; done: boolean; still: boolean }) {
  const sh = tankShark(id);
  const size = 52;
  const duration = [11, 13.5, 12.2, 9.6][lane];
  const delay = [-1.5, -6, -3.4, -8][lane];
  const body = sh.image ? (
    <Image src={sh.image} alt="" width={size} height={size} sizes={`${size}px`} className="size-full object-contain" draggable={false} />
  ) : (
    <FinMark className={cn("size-full", sh.contrarian ? "text-coral" : "text-mist")} />
  );
  return (
    <motion.div
      className="absolute"
      style={{ top: 10 + lane * 30, width: size, height: size }}
      initial={false}
      animate={still ? { left: `${12 + lane * 22}%` } : { left: ["3%", "86%", "3%"] }}
      transition={still ? { duration: 0 } : { duration, delay, ease: "easeInOut", repeat: Infinity }}
    >
      <motion.div
        className="relative size-full"
        initial={false}
        animate={still ? {} : { scaleX: [-1, -1, 1, 1, -1], y: [0, -5, 0, 4, 0], rotate: [0, -4, 0, 4, 0] }}
        transition={
          still
            ? { duration: 0 }
            : {
                scaleX: { duration, delay, times: [0, 0.48, 0.5, 0.98, 1], repeat: Infinity, ease: "linear" },
                y: { duration: 2.4 + lane * 0.3, repeat: Infinity, ease: "easeInOut" },
                rotate: { duration: 2.4 + lane * 0.3, repeat: Infinity, ease: "easeInOut" },
              }
        }
      >
        {body}
      </motion.div>
      {done && (
        <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-cyan text-navy shadow-sm" title={`${sh.name} has handed in a verdict`}>
          <Check className="size-3.5" aria-hidden />
        </span>
      )}
    </motion.div>
  );
}

/** Rising bubbles, for the water. */
function Bubbles({ still }: { still: boolean }) {
  if (still) return null;
  return (
    <>
      {[8, 23, 41, 58, 72, 91].map((left, k) => (
        <motion.span
          key={left}
          aria-hidden
          className="absolute bottom-0 block rounded-full border border-cyan/30 bg-navy/40"
          style={{ left: `${left}%`, width: 6 + (k % 3) * 3, height: 6 + (k % 3) * 3 }}
          animate={{ y: [0, -150], opacity: [0, 0.8, 0] }}
          transition={{ duration: 4 + (k % 4), delay: k * 0.9, repeat: Infinity, ease: "easeOut" }}
        />
      ))}
    </>
  );
}

export default function Judging({
  session,
  options,
  control,
  done,
  recommending,
  startedAt,
}: {
  session: TankSession;
  options: Idea[];
  control: Idea | null;
  done: string[];
  recommending: boolean;
  startedAt: string | null;
}) {
  const still = !!useReducedMotion();
  const opts: Option[] = options.map((i) => ({ name: i.name, novelty: session.novelty?.points[i.id]?.index ?? null }));
  const controlName = control?.name ?? null;
  const [start] = useState(() => (startedAt ? Date.parse(startedAt) : Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [feed, setFeed] = useState<Line[]>([]);
  const step = useRef(0);
  const seen = useRef<{ done: Set<string>; recommending: boolean }>({ done: new Set(done), recommending });

  // The chatter: every few seconds the next Shark still judging says what it is checking now.
  useEffect(() => {
    if (!opts.length) return;
    const tick = () => {
      setNow(Date.now());
      const waiting = TANK_SHARKS.filter((sh) => !seen.current.done.has(sh.id));
      if (!waiting.length || seen.current.recommending) return;
      const k = step.current++;
      const sh = waiting[k % waiting.length];
      const option = opts[Math.floor(k / waiting.length) % opts.length];
      const checks = CHECKS[sh.id];
      const text = checks[(k + Math.floor(k / opts.length)) % checks.length](option, controlName);
      setFeed((f) => [{ key: Date.now() + k, at: Date.now(), shark: sh.id, text, real: false }, ...f].slice(0, FEED_LINES));
    };
    const first = setTimeout(tick, 400); // the first line straight away, then one every few seconds
    const t = setInterval(tick, TICK_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
    // opts are rebuilt each render; the names only change between runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.map((o) => o.name).join("|"), controlName]);

  // The real moments, from the session's events: a verdict handed in, the recommendation started.
  useEffect(() => {
    const fresh = done.filter((id) => !seen.current.done.has(id));
    const lines: Line[] = fresh.map((id, k) => ({ key: Date.now() + 1000 + k, at: Date.now(), shark: id as TankSharkId, text: `${tankShark(id).name} has handed in a verdict.`, real: true }));
    if (recommending && !seen.current.recommending) lines.push({ key: Date.now() + 2000, at: Date.now(), shark: null, text: "All four verdicts are in. Writing the panel's recommendation.", real: true });
    fresh.forEach((id) => seen.current.done.add(id));
    seen.current.recommending ||= recommending;
    if (lines.length) setFeed((f) => [...lines.reverse(), ...f].slice(0, FEED_LINES));
  }, [done, recommending]);

  const live = session.mode !== "demo";
  const count = opts.length + (control ? 1 : 0);
  return (
    <Panel tone="solid" className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <PanelLabel>The Sharks are judging</PanelLabel>
          <p className="dt-num shrink-0 text-sm text-mist" aria-hidden>
            {clock(now - start)}
          </p>
        </div>
        <p role="status" aria-live="polite" className="mt-2 text-foam">
          {recommending
            ? "All four verdicts are in. Writing the panel's recommendation."
            : `${done.length} of 4 verdicts in. Each Shark scores ${count || "your"} option${count === 1 ? "" : "s"} on desirability, viability and feasibility, without seeing the others' scores or which model wrote which idea.`}
        </p>
      </div>

      <div className="relative h-37.5 overflow-hidden rounded-xl border border-line bg-linear-to-b from-cyan/5 to-cyan/15" aria-hidden>
        <Bubbles still={still} />
        {TANK_SHARKS.map((sh, lane) => (
          <Swimmer key={sh.id} id={sh.id} lane={lane} done={done.includes(sh.id)} still={still} />
        ))}
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TANK_SHARKS.map((sh) => {
          const ready = done.includes(sh.id);
          return (
            <li key={sh.id} className={cn("rounded-xl border bg-ocean px-4 py-3", sh.contrarian ? "border-coral" : "border-line")}>
              <p className="font-semibold text-foam">{sh.name}</p>
              <p className={cn("text-sm", sh.contrarian ? "text-coral" : "text-mist")}>{sh.role}</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-mist">
                {ready ? (
                  <>
                    <Check className="size-4 text-cyan" aria-hidden /> Verdict in
                  </>
                ) : (
                  <>
                    <Ping className="text-cyan" /> Judging
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ul>

      <section aria-label="Tank chatter" className="rounded-xl border border-line bg-navy px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-mist-hi">Tank chatter</p>
          <p className="text-xs text-mist">What each Shark is checking while it judges. The scores appear when the verdicts are in.</p>
        </div>
        <ol className="mt-2 space-y-1.5" aria-hidden>
          {feed.length === 0 && <li className="text-sm text-mist">The Sharks are circling the ideas…</li>}
          {feed.map((line, k) => (
            <motion.li
              key={line.key}
              initial={still ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: k > 4 ? 0.45 : 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex gap-3 text-sm"
            >
              <span className="dt-num w-10 shrink-0 text-mist">{clock(line.at - start)}</span>
              <span className={cn(line.real ? "font-medium text-foam" : "text-mist-hi")}>
                {line.shark && <span className={cn("font-semibold", tankShark(line.shark).contrarian ? "text-coral" : "text-foam")}>{tankShark(line.shark).name}: </span>}
                {line.text}
              </span>
            </motion.li>
          ))}
        </ol>
      </section>

      {live && <p className="text-xs text-mist">Live models usually take a minute or two. You can leave this page open; the verdicts are saved when they arrive.</p>}
    </Panel>
  );
}
