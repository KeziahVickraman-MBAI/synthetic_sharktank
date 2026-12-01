"use client";
// Questions → Gate 1 → Three Ideas → Gate 2 → Shark Panel → Gate 3 → Recommendation.
// Steps are numbered circles; gates (human decisions) are diamonds. Labels always shown.
import { Check } from "lucide-react";
import { stepsFor, type StepId } from "@/lib/flow";
import type { Session } from "@/lib/schemas";

export default function ProgressBar({ session, current }: { session: Session; current: StepId }) {
  const steps = stepsFor(session);
  const idx = steps.findIndex((s) => s.id === current);
  let n = 0;
  return (
    <nav aria-label="Progress" className="space-y-2">
      <div className="flex text-[13px] text-slate">
        <span style={{ flex: steps.filter((s) => s.phase === 1).length }}>Phase 1: ideation</span>
        <span style={{ flex: steps.filter((s) => s.phase === 2).length }} className="border-l-2 border-rule pl-3">
          Phase 2: Shark Panel
        </span>
      </div>
      <ol className="flex items-start">
        {steps.map((s, i) => {
          if (!s.gate) n++;
          const done = i < idx;
          const active = i === idx;
          const node = active ? "border-ink bg-ink text-white" : done ? "border-ink bg-sheet text-ink" : "border-rule bg-sheet text-slate";
          return (
            <li key={s.id} aria-current={active ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
              {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[15px] h-0.5 w-full ${done || active ? "bg-ink" : "bg-rule"}`} />}
              <span className="relative z-10 grid h-8 w-8 place-items-center">
                {s.gate ? (
                  <span className={`absolute h-6 w-6 rotate-45 rounded-sm border-2 ${node}`} />
                ) : (
                  <span className={`absolute h-8 w-8 rounded-full border-2 ${node}`} />
                )}
                <span className={`relative num text-sm font-semibold ${active ? "text-white" : ""}`}>
                  {done ? <Check className="h-4 w-4" aria-label="done" /> : s.gate ? "" : n}
                </span>
              </span>
              {/* Phones: labels hidden (current step named below the bar); larger screens: every label. */}
              <span className={`hidden text-sm leading-tight sm:block ${active ? "font-semibold text-ink" : done ? "text-ink" : "text-slate"}`}>{s.label}</span>
              <span className="sr-only sm:hidden">{s.label}</span>
            </li>
          );
        })}
      </ol>
      <p className="text-[15px] font-semibold sm:hidden">
        Now: {steps[idx]?.label}
      </p>
    </nav>
  );
}
