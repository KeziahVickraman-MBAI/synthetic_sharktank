// A peek at the brief JSON: the Stage 1 fields on one dim line each, the Stage 2 fields in full.
import type { Brief } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/ui/panel";

const STAGE_ONE = ["target_user", "problem", "context_of_use", "constraints", "budget", "challenge"] as const;

export default function BriefPeek({ brief, className }: { brief: Brief; className?: string }) {
  const full = (key: "provocation" | "persona", last: boolean) =>
    `  "${key}": ${JSON.stringify(brief[key], null, 2).replace(/\n/g, "\n  ")}${last ? "" : ","}`;
  return (
    <Panel tone="solid" pad="none" className={cn("min-w-0", className)}>
      <p className="dt-label border-b border-line px-5 py-3">Your brief, as the models will get it</p>
      <pre className="dt-num overflow-hidden p-5 text-[13px] leading-relaxed text-mist" aria-label="The brief as JSON, with the provocation and persona fields shown in full">
        {"{\n"}
        {STAGE_ONE.map((k) => (
          <span key={k} className="block overflow-hidden text-ellipsis whitespace-pre">
            {`  "${k}": ${Array.isArray(brief[k]) ? `[ ${brief[k].length} items ]` : JSON.stringify(brief[k])},`}
          </span>
        ))}
        <span className={cn("block break-words whitespace-pre-wrap", brief.provocation ? "text-foam" : "text-mist-hi")}>{full("provocation", false)}</span>
        <span className={cn("block break-words whitespace-pre-wrap", brief.persona ? "text-foam" : "text-mist-hi")}>{full("persona", true)}</span>
        {"}"}
      </pre>
    </Panel>
  );
}
