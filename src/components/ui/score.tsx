// A score in mono with its scale, and an optional thin bar.
import * as React from "react";
import { cn } from "@/lib/utils";

export function Score({ value, max, bar = false, tone = "foam", size = "md", className }: { value: number | null; max?: number; bar?: boolean; tone?: "foam" | "cyan" | "coral" | "mist"; size?: "sm" | "md" | "lg"; className?: string }) {
  const color = { foam: "text-foam", cyan: "text-cyan", coral: "text-coral", mist: "text-mist" }[tone];
  const fill = { foam: "bg-foam/70", cyan: "bg-cyan", coral: "bg-coral", mist: "bg-mist" }[tone];
  const text = { sm: "text-sm", md: "text-lg", lg: "text-3xl" }[size];
  const shown = value === null ? "–" : Number.isInteger(value) ? String(value) : value.toFixed(1);
  return (
    <span className={cn("inline-flex flex-col gap-1", className)}>
      <span className="inline-flex items-baseline gap-1">
        <span className={cn("dt-num font-semibold", text, color)}>{shown}</span>
        {max !== undefined && <span className="dt-num text-xs text-mist">/ {max}</span>}
      </span>
      {bar && max !== undefined && (
        <span className="block h-1 w-full min-w-12 overflow-hidden rounded-full bg-ocean" aria-hidden>
          <span className={cn("block h-full rounded-full", fill)} style={{ width: `${Math.max(0, Math.min(100, ((value ?? 0) / max) * 100))}%` }} />
        </span>
      )}
    </span>
  );
}
