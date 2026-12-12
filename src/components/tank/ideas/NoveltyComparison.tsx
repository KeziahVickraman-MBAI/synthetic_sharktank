"use client";

import { useState } from "react";
import { plottedRuns } from "@/lib/tank/ask";
import type { Idea, TankSession } from "@/lib/tank/types";
import AskPanel from "./AskPanel";

type Point = { id: string; name: string; score: number; idea?: Idea };

export default function NoveltyComparison({ session, onSelect }: { session: TankSession; onSelect: (idea: Idea) => void }) {
  const [focused, setFocused] = useState<Point | null>(null);
  const measured = session.ideas.flatMap((idea) => {
    const score = session.novelty?.points[idea.id]?.index;
    return score == null ? [] : [{ id: idea.id, name: idea.name, score, idea }];
  });
  const groups: { label: string; color: string; points: Point[] }[] = [
    { label: "Baseline AI answers", color: "bg-faded", points: measured.filter((p) => p.idea.set === "baseline") },
    { label: "Your ideas", color: "bg-cyan", points: measured.filter((p) => p.idea.set !== "baseline") },
    { label: "Direct AI chat", color: "bg-violet-600", points: plottedRuns(session).flatMap((run) => run.ideas.flatMap((idea, i) => idea.x == null ? [] : [{ id: `${run.id}-${i}`, name: idea.name, score: idea.x }])) },
  ];
  return <section aria-labelledby="novelty-comparison-title" className="space-y-5 rounded-xl border border-line bg-navy p-4 sm:p-6">
    <div className="space-y-2">
      <h2 id="novelty-comparison-title" className="text-lg font-semibold text-foam">Your ideas vs AI chat</h2>
      <p className="text-sm text-mist-hi">One measure: novelty. Further right means less like this run’s baseline AI answers.</p>
    </div>
    <div className="workspace-stack grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-8">
      <div className="min-w-0 space-y-5">
        {!session.novelty && <p role="status" className="text-sm text-mist">Novelty scores will appear when measurement finishes.</p>}
        {groups.map((group) => <div key={group.label} className="space-y-2">
          <h3 className="text-sm font-medium text-foam">{group.label} <span className="font-normal text-mist">({group.points.length})</span></h3>
          <div className="relative h-16 rounded-lg border border-line bg-abyss px-4">
            <div className="relative h-full">
              {[0, 25, 50, 75, 100].map((tick) => <span key={tick} aria-hidden className="absolute inset-y-0 border-l border-line" style={{ left: `${tick}%` }} />)}
              {group.points.map((point, i) => <button key={point.id} type="button" title={`${point.name}: novelty ${point.score}/100`} aria-label={`${point.name}, novelty ${point.score} out of 100${point.idea ? ". Read idea" : ""}`} onMouseEnter={() => setFocused(point)} onFocus={() => setFocused(point)} onClick={() => { setFocused(point); if (point.idea) onSelect(point.idea); }} className="absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-cyan" style={{ left: `${point.score}%`, top: `${20 + (i % 3) * 12}px` }}>
                <span className={`size-3 border-2 border-navy ${group.color} ${point.idea ? "rounded-full" : "rotate-45"}`} />
              </button>)}
              {!group.points.length && <p className="relative flex h-full items-center justify-center text-xs text-mist">{group.label === "Direct AI chat" ? "Ask a question to compare its answers" : "No scores yet"}</p>}
            </div>
          </div>
        </div>)}
        <div className="flex justify-between px-4 text-xs tabular-nums text-mist" aria-label="Novelty scale from zero to one hundred">{[0, 25, 50, 75, 100].map((tick) => <span key={tick}>{tick}</span>)}</div>
        <p aria-live="polite" className="min-h-10 text-sm text-mist-hi">{focused ? `${focused.name} · Novelty ${focused.score}/100` : "Hover or focus a point to see its score. Select one of your ideas to read it."}</p>
        <p className="text-xs text-mist">Higher novelty means greater difference—not necessarily a better idea or stronger demand.</p>
      </div>
      <AskPanel session={session} />
    </div>
  </section>;
}
