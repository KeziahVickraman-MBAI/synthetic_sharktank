"use client";
import type { StepId } from "@/lib/flow";
import type { Session } from "@/lib/schemas";

export default function ProgressBar({ session, current }: { session: Session; current: StepId }) {
  const fullFlow = session.kind === "flow";
  const stage = fullFlow
    ? current === "questions" ? 0 : current === "gate1" ? 1 : ["ideas", "gate2"].includes(current) ? 2 : 3
    : current === "questions" ? 0 : current === "entry" ? 1 : 2;
  const labels = fullFlow ? ["Your store", "Your brief", "Your pitches", "Your decision"] : ["Your store", "Your pitches", "Panel & decision"];
  const descriptions = fullFlow ? ["Discover", "Define", "Develop", "Deliver"] : [];
  return (
    <nav aria-label="Your pitch progress" className="border-b border-rule pb-5">
      <p role="status" className="mb-3 text-sm font-medium">{current === "final" ? "Complete · Your product brief is ready" : `Step ${stage + 1} of ${labels.length} · ${labels[stage]}`}{session.pending ? " · Working on your pitches…" : ""}</p>
      <ol className={`grid gap-3 sm:gap-8 ${fullFlow ? "grid-cols-4" : "grid-cols-3"}`}>
        {labels.map((label, i) => <li key={label} aria-current={i === stage ? "step" : undefined} className={`border-t-2 pt-3 text-xs sm:text-sm ${i === stage ? "border-action font-semibold text-ink" : "border-rule text-slate"}`}><span className="mr-2 tabular-nums">0{i + 1}</span>{i < stage || current === "final" ? "✓ " : ""}{label}{descriptions[i] && <span className="mt-1 hidden text-xs font-normal text-slate sm:block">{descriptions[i]}</span>}<span className="sr-only">{i < stage ? " — completed" : i === stage ? " — current" : " — upcoming"}</span></li>)}
      </ol>
    </nav>
  );
}
