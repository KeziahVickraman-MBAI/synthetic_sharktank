"use client";
import type { StepId } from "@/lib/flow";
import type { Session } from "@/lib/schemas";

export default function ProgressBar({ session, current }: { session: Session; current: StepId }) {
  const stage = ["questions", "gate1"].includes(current) ? 0 : ["ideas", "gate2", "entry"].includes(current) ? 1 : 2;
  const labels = ["Your store", session.kind === "score" ? "Your pitches" : "Product ideas", "Panel & decision"];
  return (
    <nav aria-label="Your pitch progress" className="border-b border-rule pb-5">
      <ol className="grid grid-cols-3 gap-3 sm:gap-8">
        {labels.map((label, i) => <li key={label} aria-current={i === stage ? "step" : undefined} className={`border-t-2 pt-3 text-xs sm:text-sm ${i === stage ? "border-action font-semibold text-ink" : "border-rule text-slate"}`}><span className="mr-2 tabular-nums">0{i + 1}</span>{label}<span className="sr-only">{i < stage ? " — completed" : i === stage ? " — current" : " — upcoming"}</span></li>)}
      </ol>
    </nav>
  );
}
