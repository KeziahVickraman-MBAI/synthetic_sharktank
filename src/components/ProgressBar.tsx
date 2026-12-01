"use client";
// Questions → Gate 1 → Three Ideas → Gate 2 → Shark Panel → Gate 3 → Recommendation.
// Gates are diamonds (human decision points); steps are circles. Text labels always shown.
import { stepsFor, type StepId } from "@/lib/flow";
import type { Session } from "@/lib/schemas";

export default function ProgressBar({ session, current }: { session: Session; current: StepId }) {
  const steps = stepsFor(session);
  const idx = steps.findIndex((s) => s.id === current);
  return (
    <div className="space-y-2">
      <div className="flex text-[10px] uppercase tracking-[0.2em] text-muted">
        <span style={{ flex: steps.filter((s) => s.phase === 1).length }}>Phase 1 · Ideation</span>
        <span style={{ flex: steps.filter((s) => s.phase === 2).length }} className="border-l border-line pl-3">
          Phase 2 · Shark Panel
        </span>
      </div>
      <ol className="flex items-start">
        {steps.map((s, i) => {
          const done = i < idx;
          const active = i === idx;
          const node = active
            ? "border-gold bg-gold text-ocean shadow-[0_0_16px_-2px_rgb(232_181_74/0.7)]"
            : done
              ? "border-gold/60 text-gold"
              : "border-line text-muted";
          return (
            <li key={s.id} className="flex flex-1 flex-col items-center gap-1.5 text-center relative min-w-0">
              {i > 0 && <span className={`absolute top-3.5 right-1/2 h-px w-full -z-10 ${done || active ? "bg-gold/60" : "bg-line"}`} />}
              <span
                className={`grid h-7 w-7 place-items-center border text-xs font-semibold bg-ocean ${node} ${
                  s.gate ? "rotate-45 rounded-sm scale-90" : "rounded-full"
                }`}
              >
                <span className={s.gate ? "-rotate-45" : ""}>{done ? "✓" : s.gate ? "G" : i + 1}</span>
              </span>
              <span
                className={`text-[11px] sm:text-sm leading-tight ${active ? "text-gold font-semibold" : done ? "text-ink" : "text-muted"} ${
                  s.gate ? "italic" : "display sm:text-base"
                }`}
              >
                {s.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
