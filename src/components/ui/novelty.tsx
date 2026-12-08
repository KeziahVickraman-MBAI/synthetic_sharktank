// The novelty signal lives here and nowhere else (DESIGN.md section 4): an accent outline for
// ideas far from the average, grey for ideas close to it. The names keep the word "glow" from an
// earlier theme; nothing glows.
import * as React from "react";
import { cn } from "@/lib/utils";

export const GLOW_FROM = 60; // index at or above this glows cyan
export const FADE_TO = 35; // index at or below this fades to muted blue

export type NoveltyTone = "glow" | "open" | "faded" | "unknown";

/** The one place the thresholds live. */
export function noveltyTone(index: number | null | undefined): NoveltyTone {
  if (index === null || index === undefined || Number.isNaN(index)) return "unknown";
  if (index >= GLOW_FROM) return "glow";
  if (index <= FADE_TO) return "faded";
  return "open";
}

export const NOVELTY_WORDS: Record<NoveltyTone, string> = {
  glow: "Far from the average",
  open: "Some distance from the average",
  faded: "Close to the average",
  unknown: "Not measured yet",
};

/** Glow strength from 0 to 1 for an index in the glowing range. */
export const glowStrength = (index: number) => Math.max(0, Math.min(1, (index - GLOW_FROM) / (100 - GLOW_FROM)));

/** Wraps any element and applies the glow or fade rule for its novelty index. */
export function NoveltyGlow({ index, className, style, children, ...props }: React.ComponentProps<"div"> & { index: number | null | undefined }) {
  const tone = noveltyTone(index);
  return (
    <div
      data-novelty={tone}
      className={cn(tone === "glow" && "dt-glow", tone === "faded" && "opacity-65", className)}
      style={tone === "glow" ? ({ ...style, "--glow": glowStrength(index!) } as React.CSSProperties) : style}
      {...props}
    >
      {children}
    </div>
  );
}

/** The novelty index as a mono number with its plain-English reading. */
export function NoveltyBadge({ index, showWords = false, className }: { index: number | null | undefined; showWords?: boolean; className?: string }) {
  const tone = noveltyTone(index);
  const color = tone === "glow" ? "dt-glow-text" : tone === "faded" ? "text-faded" : tone === "open" ? "text-foam" : "text-mist";
  return (
    <span className={cn("inline-flex items-baseline gap-1.5", className)} title={`Novelty index: ${NOVELTY_WORDS[tone]}`}>
      <span className={cn("dt-num text-sm font-semibold", color)} style={tone === "glow" ? ({ "--glow": glowStrength(index!) } as React.CSSProperties) : undefined}>
        {tone === "unknown" ? "–" : Math.round(index!)}
      </span>
      <span className="sr-only">novelty index out of 100. </span>
      {showWords && <span className={cn("text-xs", tone === "faded" ? "text-faded" : "text-mist")}>{NOVELTY_WORDS[tone]}</span>}
    </span>
  );
}
