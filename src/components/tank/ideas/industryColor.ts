// Each industry on the Ideas board has its own colour (the --industry-1 to --industry-6 variables in globals.css),
// picked by its place on the board, not by what is shown, so hiding an industry never changes the
// others' colours. The colour only groups things visually: every element also names the industry.
import type { CSSProperties } from "react";
import type { TankSession } from "@/lib/tank/types";

export const INDUSTRY_COLOURS = 6;

/** 1-based colour slot of an industry on the board (1 when it is not on the board). */
export function industrySlot(s: Pick<TankSession, "industries">, industryId: string | null | undefined): number {
  const k = industryId ? (s.industries ?? []).indexOf(industryId) : -1;
  return (Math.max(0, k) % INDUSTRY_COLOURS) + 1;
}

/** Sets `--ind` (the colour) and `--ind-soft` (a light tint of it) for the element and its children. */
export function industryStyle(s: Pick<TankSession, "industries">, industryId: string | null | undefined): CSSProperties {
  const c = `var(--industry-${industrySlot(s, industryId)})`;
  return { "--ind": c, "--ind-soft": `color-mix(in srgb, ${c} 9%, white)` } as CSSProperties;
}
