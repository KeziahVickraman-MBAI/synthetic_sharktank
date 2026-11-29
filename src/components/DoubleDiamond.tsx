"use client";
// Double diamond progress bar (spec part 1c, section 1). Shown on every session screen.
// Diverge halves are teal, converge halves are violet; the current phase glows.
// Phase names, modes and steps are always written out in text, never colour alone.
import { COMING, PHASES, TONE_TEXT, stepPhase, stepsFor, type PhaseId, type StepId } from "@/lib/diamond";
import type { Session } from "@/lib/schemas";

const HALF: Record<PhaseId, string> = {
  // viewBox 0 0 800 120: two diamonds, each split into a diverge and a converge half.
  discover: "0,60 197,3 197,117",
  define: "203,3 400,60 203,117",
  develop: "400,60 597,3 597,117",
  deliver: "603,3 800,60 603,117",
};

const COLOR = {
  diverge: { on: "fill-near/25 stroke-near", done: "fill-near/10 stroke-near/40", text: "text-near", chip: "border-near/50 text-near bg-near/10" },
  converge: { on: "fill-stretch/25 stroke-stretch", done: "fill-stretch/10 stroke-stretch/40", text: "text-stretch", chip: "border-stretch/50 text-stretch bg-stretch/10" },
};

export default function DoubleDiamond({
  session,
  reached,
  active,
  onSelect,
}: {
  session: Session;
  reached: StepId;
  active: StepId;
  onSelect?: (s: StepId) => void;
}) {
  const steps = stepsFor(session);
  const reachedIdx = steps.findIndex((s) => s.id === reached);
  const activePhase = stepPhase(active);
  const reachedPhaseIdx = PHASES.findIndex((p) => p.id === stepPhase(reached));
  const current = PHASES.find((p) => p.id === activePhase)!;
  const tone = TONE_TEXT[current.tone];

  return (
    <div className="space-y-3">
      <svg viewBox="0 0 800 120" preserveAspectRatio="none" className="h-12 w-full sm:h-16" aria-hidden="true">
        {PHASES.map((p, i) => {
          const c = COLOR[p.mode];
          const cls =
            p.id === activePhase
              ? `${c.on} drop-shadow-[0_0_10px_rgb(232_181_74/0.35)]`
              : i <= reachedPhaseIdx
                ? c.done
                : "fill-transparent stroke-line [stroke-dasharray:6_6]";
          return <polygon key={p.id} points={HALF[p.id]} className={`${cls} transition-all duration-500`} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>

      <ol className="grid grid-cols-4 gap-2">
        {PHASES.map((p) => {
          const c = COLOR[p.mode];
          const isCurrent = p.id === activePhase;
          return (
            <li key={p.id} className="min-w-0 space-y-1.5">
              <div className={`display text-lg sm:text-2xl ${isCurrent ? c.text : "text-ink/70"}`}>{p.label}</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted">
                {p.mode} · <span className="hidden sm:inline">{p.goal.toLowerCase()}</span>
              </div>
              <div className="flex flex-col items-start gap-1">
                {steps
                  .filter((s) => s.phase === p.id)
                  .map((s) => {
                    const idx = steps.findIndex((x) => x.id === s.id);
                    const available = idx <= reachedIdx;
                    const isActive = s.id === active;
                    return (
                      <button
                        key={s.id}
                        disabled={!available || !onSelect}
                        onClick={() => onSelect?.(s.id)}
                        className={`truncate text-left text-xs sm:text-sm transition disabled:cursor-default ${
                          isActive ? "font-semibold text-gold" : available ? "text-ink hover:text-gold" : "text-muted"
                        }`}
                      >
                        {isActive ? "● " : available ? "✓ " : "○ "}
                        {s.label}
                      </button>
                    );
                  })}
                {COMING[p.id].map((label) => (
                  <span key={label} title="Coming in a later round" className="truncate text-xs text-muted/50 sm:text-sm">
                    ○ {label}
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`chip font-semibold uppercase tracking-wider ${COLOR[current.mode].chip}`}>{tone.label}</span>
        <span className="text-muted">
          {current.label} is a <strong className="text-ink/90">{current.mode}</strong> phase, so the AI&apos;s tone is: {tone.text}
        </span>
      </div>
    </div>
  );
}
