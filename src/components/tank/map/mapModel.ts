// Pure helpers for the Divergence screen: where each idea sits on the map, and the words for a set.
import type { NoveltyDetail } from "@/lib/tank/novelty";
import type { Idea, NoveltyPoint, TankSession } from "@/lib/tank/types";

export type IdeaKind = "baseline" | "platform" | "tree";
export const KIND_LABEL: Record<IdeaKind, string> = { baseline: "Baseline", platform: "Platform", tree: "Grown in the tree" };
export const ideaKind = (i: Pick<Idea, "set" | "op">): IdeaKind => (i.op !== "generate" ? "tree" : i.set === "baseline" ? "baseline" : "platform");

/** The fixture session's placeholder numbers: not a measurement. */
export const isPlaceholderEngine = (engine: string) => engine.startsWith("sample");

export interface MapPoint {
  idea: Idea;
  point: NoveltyPoint;
  kind: IdeaKind;
  /** Distance from the baseline centre in typical baseline distances (null when the baseline ideas are identical). */
  ratio: number | null;
  /** Position in ring units, baseline centre at 0,0, y pointing up. */
  px: number;
  py: number;
}

export interface MapLayout {
  points: MapPoint[];
  /** True when the distance from the centre is drawn exactly (rings can be read). */
  exact: boolean;
  /** Ring radii, in typical baseline distances. */
  rings: number[];
  /** The ring that just holds every baseline idea. */
  baselineEdge: number;
}

/**
 * The map is drawn around the centre of the baseline ideas. How FAR an idea sits from the centre
 * is its measured distance (so the rings are exact); WHICH WAY it sits comes from the 2D view of
 * meaning in novelty.points (x, y), which is only an approximation.
 */
export function layoutMap(session: TankSession, novelty: NoveltyDetail): MapLayout {
  const measured = session.ideas.filter((i) => novelty.points[i.id]);
  const base = measured.filter((i) => i.set === "baseline");
  const cx = base.length ? base.reduce((t, i) => t + novelty.points[i.id].x, 0) / base.length : 0;
  const cy = base.length ? base.reduce((t, i) => t + novelty.points[i.id].y, 0) / base.length : 0;
  const radius = novelty.baseline_radius;
  const exact = radius > 0;
  const points = measured.map((idea, k): MapPoint => {
    const point = novelty.points[idea.id];
    const dx = point.x - cx;
    const dy = point.y - cy;
    const len = Math.hypot(dx, dy);
    const kind = ideaKind(idea);
    if (!exact) return { idea, point, kind, ratio: null, px: dx, py: dy };
    const ratio = point.dist / radius;
    const angle = len > 1e-6 ? Math.atan2(dy, dx) : k * 2.39996; // no direction to go on: spread such ideas evenly
    return { idea, point, kind, ratio, px: ratio * Math.cos(angle), py: ratio * Math.sin(angle) };
  });
  const furthest = Math.max(1, ...points.map((p) => p.ratio ?? 0));
  const step = Math.max(1, Math.ceil(furthest / 6));
  const rings: number[] = [];
  if (exact) for (let r = step; r <= Math.ceil(furthest); r += step) rings.push(r);
  const baselineEdge = exact ? Math.max(0, ...points.filter((p) => p.idea.set === "baseline").map((p) => p.ratio ?? 0)) : 0;
  return { points, exact, rings, baselineEdge };
}

/** A distance to three decimals. */
export const fmtDist = (d: number | null | undefined) => (d === null || d === undefined ? "–" : d.toFixed(3));
/** "2.3×" */
export const fmtTimes = (r: number | null | undefined) => (r === null || r === undefined || !Number.isFinite(r) ? "–" : `${r.toFixed(1)}×`);
