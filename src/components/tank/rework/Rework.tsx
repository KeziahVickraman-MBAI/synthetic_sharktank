"use client";
// The rework loop on screen (src/lib/tank/rework.ts):
// - ReworkBox: what the feedback says, an optional note, and "Rework into version n".
// - VersionTrail: every version of an idea, with the scores each had when it was reworked and
//   the current version's, so you can see whether each round paid off.
import { useState } from "react";
import { ArrowDown, ArrowUp, Minus, RefreshCcw, Repeat2 } from "lucide-react";
import { currentScores, headline, REWORK_LABEL, versionTrail, type Feedback, type ReworkFrom } from "@/lib/tank/rework";
import type { Idea, TankSession } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Ping } from "@/components/ui/sonar";
import { useTank } from "../TankProvider";

export const reworkKey = (ideaId: string) => `rework:${ideaId}`;

export function ReworkBox({ idea, feedback, from, intro, onDone, className }: { idea: Idea; feedback: Feedback | null; from: Exclude<ReworkFrom, "ideas">; intro: string; onDone?: () => void; className?: string }) {
  const { call, busy, busyKeys } = useTank();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const working = busy(reworkKey(idea.id));
  const other = busyKeys.some((k) => k.startsWith("rework:") && k !== reworkKey(idea.id));
  const next = (idea.earlier?.length ?? 0) + 2;
  const id = `rework-${from}-${idea.id}`;

  const go = async () => {
    setError(null);
    try {
      await call("rework", { ideaId: idea.id, from, note }, { key: reworkKey(idea.id), quiet: true });
      setNote("");
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section aria-labelledby={`${id}-title`} className={cn("rounded-xl border border-cyan/40 bg-cyan-soft/40 p-4", className)}>
      <p id={`${id}-title`} className="flex items-center gap-2 font-medium text-foam">
        <Repeat2 className="size-4 text-cyan" aria-hidden />
        Rework it into version {next}
      </p>
      <p className="mt-1 text-sm text-mist">{intro}</p>
      {feedback ? (
        <>
          <ul className="mt-3 space-y-1.5 text-sm text-mist-hi">
            {feedback.points.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-cyan" aria-hidden />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <Label htmlFor={id} className="mt-4 block text-sm">
            Your own direction <span className="font-normal text-mist">(optional)</span>
          </Label>
          <Textarea id={id} rows={2} className="mt-2" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="For example: keep it card-sized, but make the button easier to find" disabled={working} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={go} disabled={working || other}>
              {working ? <Ping /> : <RefreshCcw aria-hidden />}
              {working ? "Reworking…" : `Rework into version ${next}`}
            </Button>
            <span className="text-xs text-mist">The new version takes this one&rsquo;s place and stays kept. This version is saved in the trail.</span>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm text-coral">
              {error}
            </p>
          )}
        </>
      ) : (
        <p className="mt-3 text-sm text-mist">{from === "prototype" ? "Score the design first: the rework is built from its scores." : "The Sharks have not judged this version yet."}</p>
      )}
    </section>
  );
}

function Delta({ before, after }: { before: number; after: number }) {
  const d = Math.round((after - before) * 10) / 10;
  if (d === 0)
    return (
      <span className="inline-flex items-center text-xs text-mist">
        <Minus className="size-3" aria-hidden />
        <span className="sr-only">no change</span>
      </span>
    );
  const up = d > 0;
  return (
    <span className={cn("inline-flex items-center text-xs font-medium", up ? "text-cyan" : "text-coral")}>
      {up ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
      {Math.abs(d)}
    </span>
  );
}

/** Every version of the idea, first to current. Nothing when there has been no rework yet. */
export function VersionTrail({ session, idea, focus, className }: { session: TankSession; idea: Idea; focus?: ReworkFrom; className?: string }) {
  const steps = versionTrail(idea);
  if (steps.length < 2) return null;
  return (
    <section aria-label={`Versions of ${idea.name}`} className={cn("space-y-2", className)}>
      <p className="text-sm font-medium text-foam">The rework trail</p>
      <ol className="space-y-2">
        {steps.map((st, k) => {
          const from = st.reworked?.from ?? focus ?? steps[k - 1]?.reworked?.from ?? "ideas";
          const then = st.reworked?.scores ?? null;
          // The scores to compare with: the next snapshot of the same kind, or the current version's.
          const laterSnap = steps.slice(k + 1).find((x) => x.reworked?.from === from && x.reworked.scores)?.reworked?.scores ?? currentScores(session, idea, from);
          const nums = then ? headline(from, then) : st.current ? (() => {
            const now = currentScores(session, idea, from);
            return now ? headline(from, now) : [];
          })() : [];
          const after = laterSnap ? headline(from, laterSnap) : [];
          return (
            <li key={st.version} className={cn("rounded-lg border px-3 py-2", st.current ? "border-cyan bg-navy" : "border-line bg-ocean")}>
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="dt-num text-xs text-mist">v{st.version}</span>
                <span className="font-medium text-foam">{st.name}</span>
                {st.current && <span className="text-xs text-cyan">current</span>}
              </p>
              {nums.length > 0 && (
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mist">
                  {nums.map((n) => {
                    const a = st.current ? null : after.find((x) => x.label === n.label);
                    return (
                      <span key={n.label} className="inline-flex items-center gap-1">
                        {n.label} <span className="dt-num text-foam">{n.value}</span>/{n.max}
                        {a && <Delta before={n.value} after={a.value} />}
                      </span>
                    );
                  })}
                </p>
              )}
              {st.reworked && <p className="mt-1 text-xs text-mist">Reworked from {REWORK_LABEL[st.reworked.from]}.</p>}
              {st.current && st.change && <p className="mt-1 text-xs text-mist-hi">{st.change}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
