"use client";
import type { StepId } from "@/lib/flow";
import type { Session } from "@/lib/schemas";

export default function ProgressBar({ session, current }: { session: Session; current: StepId }) {
  const fullFlow = session.kind === "flow";
  const stage = fullFlow
    ? current === "questions" ? 0 : current === "gate1" ? 1 : ["ideas", "gate2"].includes(current) ? 2 : 3
    : current === "questions" ? 0 : current === "entry" ? 1 : 2;
  const labels = fullFlow ? ["Discover", "Define", "Develop", "Deliver"] : ["Your store", "Your pitches", "Panel & decision"];
  const descriptions = fullFlow ? ["Your store", "Your brief", "Product ideas", "Choose what to test"] : [];
  return (
    <nav aria-label="Your pitch progress" className="border-b border-rule pb-5">
      <ol className={`grid gap-3 sm:gap-8 ${fullFlow ? "grid-cols-4" : "grid-cols-3"}`}>
        {labels.map((label, i) => <li key={label} aria-current={i === stage ? "step" : undefined} className={`border-t-2 pt-3 text-xs sm:text-sm ${i === stage ? "border-action font-semibold text-ink" : "border-rule text-slate"}`}><span className="mr-2 tabular-nums">0{i + 1}</span>{label}{descriptions[i] && <span className="mt-1 hidden text-xs font-normal text-slate sm:block">{descriptions[i]}</span>}<span className="sr-only">{i < stage ? " — completed" : i === stage ? " — current" : " — upcoming"}</span></li>)}
      </ol>
    </nav>
  );
}
