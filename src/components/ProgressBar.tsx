"use client";
// Compact stage progress, grouped by the two main functions: Ideate and Evaluate.
// Each stage shows completed / current / upcoming, plus loading and error states.
import { useSyncExternalStore } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { FUNCTIONS, displayStep, stepsFor, type StepId } from "@/lib/flow";
import type { Session } from "@/lib/schemas";
import { generatingSlot, requestError, serverGeneratingSlot, serverRequestError, subscribeRequests } from "./steps/common";

const WORKING: Record<string, string> = {
  ideas: "Generating your three ideas…",
  regen: "Generating a replacement idea…",
  panel: "The Sharks are reviewing your ideas…",
};

export default function ProgressBar({ session, current }: { session: Session; current: StepId }) {
  const steps = stepsFor(session);
  const now = steps.findIndex((s) => s.id === displayStep(current));
  const error = useSyncExternalStore(subscribeRequests, requestError, serverRequestError);
  const generating = useSyncExternalStore(subscribeRequests, generatingSlot, serverGeneratingSlot);
  const slot = session.pending?.slot ?? generating; // operator mode: pending; AI mode: request in flight
  const loading = !!slot;
  const complete = current === "final";

  const status = error
    ? "Something went wrong. Your work is saved; try the last action again."
    : loading
      ? WORKING[slot!] ?? "Working…"
      : complete
        ? `${steps[now].label} · your direction is ready to refine or test`
        : `Step ${now + 1} of ${steps.length} · ${steps[now].label}`;

  return (
    <nav aria-label="Your progress" className="border-b border-rule pb-2">
      <p role="status" aria-live="polite" className={`mb-2 flex items-center gap-2 text-sm font-medium ${error ? "text-weak" : ""}`}>
        {error ? <AlertCircle className="h-4 w-4 shrink-0" aria-hidden /> : loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : null}
        {status}
      </p>
      <div className="flex gap-4 sm:gap-8">
        {FUNCTIONS.map((fn) => {
          const group = steps.map((s, i) => ({ ...s, i })).filter((s) => s.phase === fn.phase);
          return (
            <div key={fn.name} className="min-w-0" style={{ flex: group.length }}>
              <p className="label mb-1">{fn.name}</p>
              <ol className="grid gap-2 sm:gap-4" style={{ gridTemplateColumns: `repeat(${group.length}, minmax(0, 1fr))` }}>
                {group.map((s) => {
                  const done = s.i < now || (complete && s.i === now);
                  const active = s.i === now && !complete;
                  return (
                    <li
                      key={s.id}
                      aria-current={s.i === now ? "step" : undefined}
                      className={`flex min-w-0 items-center gap-1.5 border-t-2 pt-1.5 text-xs sm:text-sm ${
                        active ? (error ? "border-weak font-semibold text-ink" : "border-action font-semibold text-ink") : done ? "border-ink/60 text-ink" : "border-rule text-slate"
                      }`}
                    >
                      {done ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      ) : active && loading ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />
                      ) : active && error ? (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-weak" aria-hidden />
                      ) : (
                        <span className="tabular-nums">{s.i + 1}</span>
                      )}
                      <span className="hidden truncate sm:inline">{s.label}</span>
                      <span className="sr-only sm:hidden">{s.label}</span>
                      <span className="sr-only">
                        ({s.stage}){done ? ", completed" : active ? (loading ? ", in progress" : error ? ", needs attention" : ", current") : ", upcoming"}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
