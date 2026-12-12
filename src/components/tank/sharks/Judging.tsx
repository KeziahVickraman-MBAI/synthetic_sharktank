"use client";
// Stage 5 while the Sharks are judging: the four Sharks race in lanes to the finish (a Shark touches the wall when its verdict is in), and a running feed says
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

const LANE_H = 50;
const SHARK = 42;
const PLACES = ["1st", "2nd", "3rd", "4th"];

/**
 * How far along its lane a Shark still judging is (0 to 0.88): it closes in on the finish but only
 * touches the wall when its verdict is actually in. Each lane has its own pace and surges, so the
 * lead changes hands. Paced for a panel that ends within 45 seconds.
 */
function raceProgress(lane: number, elapsedMs: number) {
  const t = elapsedMs / 1000;
  const pace = [16, 13, 19, 14.5][lane]; // a panel ends within 45 seconds, live or sample
  const base = 0.86 * (1 - Math.exp(-t / pace));
  const surge = 0.035 * Math.sin(t / (1.7 + lane * 0.45) + lane * 1.3) * Math.min(1, t / 4);
  return Math.max(0, Math.min(0.88, base + surge));
}

/** One Shark racing its lane toward the finish line, bobbing and wiggling as it swims. */
function Racer({ id, lane, progress, place, still }: { id: TankSharkId; lane: number; progress: number; place: number | null; still: boolean }) {
  const sh = tankShark(id);
  const done = place !== null;
  const body = sh.image ? (
    <Image src={sh.image} alt="" width={SHARK} height={SHARK} sizes={`${SHARK}px`} className="size-full object-contain" draggable={false} />
  ) : (
    <FinMark className={cn("size-full", sh.contrarian ? "text-coral" : "text-mist")} />
  );
  const swim = (lane % 2 ? 0.55 : 0.48) + lane * 0.04;
  return (
    <div className="absolute inset-x-0" style={{ top: lane * LANE_H, height: LANE_H }}>
      {/* the lane's name at the start wall */}
      <span className={cn("absolute top-1 left-2 text-[10px] font-semibold tracking-wide uppercase", sh.contrarian ? "text-coral/70" : "text-mist/80")}>{sh.name}</span>
      {/* the track the Shark moves along: from just after the start wall to the finish line */}
      <div className="absolute inset-y-0 right-9 left-14">
        <motion.div
          className="absolute"
          style={{ top: (LANE_H - SHARK) / 2, width: SHARK, height: SHARK }}
          initial={false}
          animate={{ left: `${progress * 100}%`, x: -progress * SHARK }}
          transition={still ? { duration: 0 } : done ? { type: "spring", stiffness: 70, damping: 14 } : { duration: 1.1, ease: "linear" }}
        >
          {/* the wake behind a Shark still swimming */}
          {!still && !done && (
            <motion.span
              aria-hidden
              className="absolute top-1/2 right-full h-0.5 -translate-y-1/2 rounded-full bg-cyan/40"
              animate={{ width: [10, 22, 10], opacity: [0.3, 0.7, 0.3] }}
              transition={{ duration: swim * 2, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
          <motion.div
            className="relative size-full"
            style={{ scaleX: -1 }} // the pictures face left; the race goes right
            initial={false}
            animate={still || done ? { y: 0, rotate: 0 } : { y: [0, -4, 0, 3, 0], rotate: [0, -6, 0, 6, 0] }}
            transition={still || done ? { duration: 0.3 } : { duration: swim * 2, repeat: Infinity, ease: "easeInOut" }}
          >
            {body}
          </motion.div>
          {done && (
            <motion.span
              initial={still ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              className={cn("absolute -top-1 -right-2 rounded-full px-1.5 py-px text-[10px] font-bold shadow-sm", place === 0 ? "bg-cyan text-navy" : "bg-foam text-navy")}
              title={`${sh.name} has handed in a verdict`}
            >
              {PLACES[place]}
            </motion.span>
          )}
        </motion.div>
      </div>
    </div>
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
  // The race clock: a steadier tick than the chatter, so the Sharks move every second.
  const [raceNow, setRaceNow] = useState(() => Date.now());
  useEffect(() => {
    if (recommending || done.length >= TANK_SHARKS.length) return;
    const t = setInterval(() => setRaceNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [recommending, done.length]);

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

      <div className="relative overflow-hidden rounded-xl border border-line bg-linear-to-b from-cyan/5 to-cyan/15" style={{ height: LANE_H * TANK_SHARKS.length }} aria-hidden>
        <Bubbles still={still} />
        {/* lane ropes */}
        {TANK_SHARKS.slice(1).map((sh, k) => (
          <span key={sh.id} className="absolute inset-x-0 border-t-2 border-dashed border-cyan/25" style={{ top: (k + 1) * LANE_H - 1 }} />
        ))}
        {/* start wall and chequered finish line */}
        <span className="absolute inset-y-0 left-14 border-l border-cyan/30" />
        <span
          className="absolute inset-y-0 right-6 w-3 opacity-60"
          style={{ backgroundImage: "repeating-conic-gradient(var(--color-foam, #fff) 0 25%, var(--color-navy, #111) 0 50%)", backgroundSize: "6px 6px" }}
        />
        {TANK_SHARKS.map((sh, lane) => {
          const at = done.indexOf(sh.id);
          return <Racer key={sh.id} id={sh.id} lane={lane} place={at >= 0 ? at : null} progress={at >= 0 ? 1 : raceProgress(lane, raceNow - start)} still={still} />;
        })}
      </div>

      <ul className="workspace-stack grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

      {live && <p className="text-xs text-mist">The panel finishes within 45 seconds. A Shark whose model is slower than that hands in its sample verdict, and the results say which.</p>}
    </Panel>
  );
}
