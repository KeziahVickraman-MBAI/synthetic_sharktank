"use client";
// "Industries shown": one toggle per industry on the board, with Select all and Clear all. It only
// changes what the map draws (presentation state); it never removes an industry or touches the
// shortlist. On wider screens it stays under the stage bar while the map scrolls.
import { Check } from "lucide-react";
import type { Industry } from "../../../../config/tank/industries";
import { countLabel } from "@/lib/tank/industryFilter";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { IndustryIcon } from "./icons";
import { industryStyle } from "./industryColor";

export default function IndustryFilter({ industries, board, hidden, onToggle, onSelectAll, onClearAll, className, protectedIds = [] }: { industries: Industry[]; /** The board order the colours come from. */ board: { industries?: string[] | null }; hidden: readonly string[]; protectedIds?: readonly string[]; onToggle: (id: string) => void; onSelectAll: () => void; onClearAll: () => void; className?: string }) {
  const shown = industries.length - industries.filter((x) => hidden.includes(x.id)).length;
  return (
    <details className={cn("space-y-2", className)}><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Industries ({industries.length})</summary>
      <p className="text-xs text-mist">Filter the map. Moonshot directions always stay visible; the matrix lists every idea.</p>
      <div role="group" aria-labelledby="industries-shown">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="industries-shown" className="text-[15px] font-semibold text-foam">
          Industries shown
        </h2>
        <p className="text-sm text-mist" aria-live="polite">
          {countLabel(shown, industries.length)}
        </p>
        <span className="flex items-center gap-1">
          <Button size="sm" variant="ghost" className="min-h-11" onClick={onSelectAll} disabled={shown === industries.length}>
            Select all
          </Button>
          <Button size="sm" variant="ghost" className="min-h-11" onClick={onClearAll} disabled={shown === protectedIds.length}>
            Hide optional industries
          </Button>
        </span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {industries.map((industry) => {
          const on = !hidden.includes(industry.id);
          return (
            <li key={industry.id} style={industryStyle({ industries: board.industries ?? [] }, industry.id)}>
              <button
                type="button"
                aria-pressed={on}
                disabled={protectedIds.includes(industry.id)}
                onClick={() => onToggle(industry.id)}
                title={protectedIds.includes(industry.id) ? "This direction contains a moonshot and stays visible" : on ? `Hide ${industry.name} from the map` : `Show ${industry.name} on the map`}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors duration-200 ease-out motion-reduce:transition-none",
                  on ? "border-foam bg-[var(--ind-soft)] text-foam hover:bg-ocean" : "border-dashed border-line-strong bg-navy text-mist hover:bg-ocean hover:text-foam",
                )}
              >
                {/* The box and its tick say "shown" as well as the colour does. */}
                <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-foam bg-foam text-navy" : "border-line-strong bg-navy")} aria-hidden>
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
                <IndustryIcon name={industry.icon} className={cn("size-4 shrink-0", on && "text-[var(--ind)]")} />
                {industry.name}{protectedIds.includes(industry.id) && <span className="text-xs font-normal">· Moonshot</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div></details>
  );
}
