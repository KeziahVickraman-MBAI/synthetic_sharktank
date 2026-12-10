// Stage 4 (Prototype): the words the screen leads with, worked out in one place so they can be
// tested. Three different measures are kept apart on purpose:
//   Novelty        how different the IDEA is from the obvious answer (0-100)
//   Design scores  an assessment of THIS 3D PROTOTYPE (usability, practicality, aesthetics, out of 10)
//   Shark scores   an assessment of the PRODUCT PROPOSITION (three lenses, out of 30)
// Nothing here claims a rework paid off unless the same kind of result exists for both versions.
// Pure: safe on the server, in the browser and in tests.
import { DESIGN_DIMENSIONS, HEADLINE_KEYS, reviewIsCurrent } from "./designReview";
import { readPanel } from "./panel";
import { headline, versionAt, versionOf, type ReworkFrom, type ScoreSnapshot } from "./rework";
import { TOTAL_MAX, type Idea, type PrintReport, type TankSession } from "./types";

export const MEASURE_TIPS = {
  novelty: "Novelty: how different the idea is from the obvious answer, 0 to 100. It describes the idea, not this prototype.",
  design: "Design scores: an assessment of this 3D prototype on usability, practicality and aesthetics, out of 10 each.",
  sharks: `Shark scores: the panel's assessment of the product proposition on desirability, viability and feasibility, out of ${TOTAL_MAX}.`,
  print: "Print check: whether the 3D model prints as one solid piece on a 220 mm printer.",
} as const;

export type ReadinessTone = "ok" | "pending" | "warn";
export interface ReadinessItem {
  key: "print" | "novelty" | "design" | "sharks";
  label: string;
  value: string;
  tone: ReadinessTone;
  tip: string;
}

/** What the Sharks said about this idea, and whether it was about the current version. */
export type SharksStatus = { state: "none" } | { state: "current"; version: number; scores: ScoreSnapshot } | { state: "stale"; version: number; scores: ScoreSnapshot };

export function sharksStatus(s: Pick<TankSession, "panel" | "novelty">, idea: Idea): SharksStatus {
  const panel = readPanel(s);
  const rank = panel?.ranking.find((r) => r.idea_id === idea.id);
  if (!panel || !rank) return { state: "none" };
  const version = versionAt(idea, panel.created_at);
  const scores: ScoreSnapshot = { total: rank.total, ...rank.lens };
  return { state: version === versionOf(idea) ? "current" : "stale", version, scores };
}

/** The current version's design scores, if the review is for the model as it is now. */
export function designScores(idea: Idea): ScoreSnapshot | null {
  const m = idea.model3d;
  return m?.review && reviewIsCurrent(m) ? Object.fromEntries(DESIGN_DIMENSIONS.map((d) => [d.key, m.review!.scores[d.key].score])) : null;
}

const designLine = (sc: ScoreSnapshot) => HEADLINE_KEYS.map((k) => `${DESIGN_DIMENSIONS.find((d) => d.key === k)!.label.toLowerCase()} ${sc[k]}`).join(", ");

export interface ReadinessInput {
  idea: Idea;
  session: Pick<TankSession, "panel" | "novelty">;
  /** The report on screen (a slider preview's, or the saved model's). */
  report?: PrintReport | null;
  /** The 3D model is being written or built. */
  building?: boolean;
  /** The design scores are being worked out. */
  scoring?: boolean;
  /** The sliders moved and the change is not saved. */
  dirty?: boolean;
}

export interface Readiness {
  version: number;
  items: ReadinessItem[];
  /** Things that need attention, always shown in words. */
  warnings: string[];
}

export function readiness({ idea, session, report, building = false, scoring = false, dirty = false }: ReadinessInput): Readiness {
  const m = idea.model3d;
  const version = versionOf(idea);
  const shown = report ?? m?.report ?? null;
  const items: ReadinessItem[] = [];
  const warnings: string[] = [];

  // The print check.
  if (shown) items.push({ key: "print", label: "Print", value: shown.printable ? "printable" : "needs work", tone: shown.printable ? "ok" : "warn", tip: MEASURE_TIPS.print });
  else items.push({ key: "print", label: "Print", value: building ? "building the model" : m?.error ? "not built" : "no model yet", tone: m?.error && !building ? "warn" : "pending", tip: MEASURE_TIPS.print });
  if (shown && !shown.printable) warnings.push(`Needs work to print: ${shown.warnings[0] ?? "it fails a printability check"}.`.replace(/\.\.$/, "."));
  if (dirty) warnings.push("Unsaved dimension changes: save or reset them in “Adjust the design dimensions”.");

  // Novelty: about the idea.
  const n = session.novelty?.points[idea.id]?.index;
  items.push({ key: "novelty", label: "Novelty", value: typeof n === "number" ? `${Math.round(n)} / 100` : "measuring", tone: typeof n === "number" ? "ok" : "pending", tip: MEASURE_TIPS.novelty });

  // Design scores: about this prototype.
  const design = designScores(idea);
  if (design) items.push({ key: "design", label: "Design scores", value: designLine(design), tone: "ok", tip: MEASURE_TIPS.design });
  else if (scoring) items.push({ key: "design", label: "Design scores", value: "scoring", tone: "pending", tip: MEASURE_TIPS.design });
  else if (m?.review) items.push({ key: "design", label: "Design scores", value: "out of date (the model changed)", tone: "pending", tip: MEASURE_TIPS.design });
  else items.push({ key: "design", label: "Design scores", value: "not scored yet", tone: "pending", tip: MEASURE_TIPS.design });

  // Shark scores: about the product proposition.
  const sh = sharksStatus(session, idea);
  if (sh.state === "current") items.push({ key: "sharks", label: "Sharks", value: `${sh.scores.total} / ${TOTAL_MAX} (judged v${sh.version})`, tone: "ok", tip: MEASURE_TIPS.sharks });
  else if (sh.state === "stale") items.push({ key: "sharks", label: "Sharks", value: `judged v${sh.version} (out of date)`, tone: "pending", tip: MEASURE_TIPS.sharks });
  else items.push({ key: "sharks", label: "Sharks", value: "not judged yet", tone: "pending", tip: MEASURE_TIPS.sharks });

  return { version, items, warnings };
}

// ---------- after a rework ----------

export type ReworkStage = "rebuilding" | "unbuilt" | "scoring" | "unscored" | "ready";

/** Where the current version stands: being rebuilt, being scored, waiting, or scored. */
export function reworkStage(idea: Idea, { building = false, scoring = false }: { building?: boolean; scoring?: boolean } = {}): ReworkStage {
  const m = idea.model3d;
  if (building) return "rebuilding";
  if (!m?.report) return "unbuilt";
  if (designScores(idea)) return "ready";
  return scoring ? "scoring" : "unscored";
}

export const REWORK_STAGE_WORDS: Record<ReworkStage, (v: number) => string> = {
  rebuilding: (v) => `Rebuilding the 3D model for version ${v}…`,
  unbuilt: (v) => `The 3D model for version ${v} is not built yet.`,
  scoring: (v) => `Scoring version ${v}…`,
  unscored: (v) => `Version ${v} is built but not scored yet.`,
  ready: (v) => `Version ${v} is scored.`,
};

// ---------- the version history ----------

export interface MeasureValue {
  label: string;
  value: number;
  max: number;
  /** Change from the version before, only when that version has the same kind of result. */
  delta: number | null;
}
export type Measure = { state: "scored"; values: MeasureValue[] } | { state: "pending" } | { state: "from"; version: number } | { state: "none" };

export interface TrailRow {
  version: number;
  name: string;
  current: boolean;
  /** Where the rework that replaced this version came from (null for the current one). */
  reworkedFrom: ReworkFrom | null;
  change: string | null;
  design: Measure;
  sharks: Measure;
}

const scored = (from: ReworkFrom, sc: ScoreSnapshot): Measure => ({ state: "scored", values: headline(from, sc).map((h) => ({ ...h, delta: null })) });

/**
 * Every version, first to current, with the design scores and the Sharks' scores each one is known
 * to have had. A change is set only between two neighbouring versions that both have the same kind.
 */
export function trailRows(idea: Idea, now: { design: ScoreSnapshot | null; sharks: SharksStatus }): TrailRow[] {
  const earlier = idea.earlier ?? [];
  const current = earlier.length + 1;
  const sh = now.sharks;
  const rows: TrailRow[] = earlier.map((v, k) => {
    const version = k + 1;
    const from = v.reworked_from ?? "ideas";
    const snap = v.scores ?? null;
    return {
      version,
      name: v.name,
      current: false,
      reworkedFrom: from,
      change: null,
      design: from === "prototype" && snap ? scored("prototype", snap) : { state: "none" },
      sharks: from === "sharks" && snap ? scored("sharks", snap) : sh.state !== "none" && sh.version === version ? scored("sharks", sh.scores) : { state: "none" },
    };
  });
  rows.push({
    version: current,
    name: idea.name,
    current: true,
    reworkedFrom: null,
    change: idea.change,
    design: now.design ? scored("prototype", now.design) : { state: "pending" },
    sharks: sh.state === "current" ? scored("sharks", sh.scores) : sh.state === "stale" ? { state: "from", version: sh.version } : { state: "pending" },
  });

  for (let k = 1; k < rows.length; k++)
    for (const kind of ["design", "sharks"] as const) {
      const a = rows[k - 1][kind];
      const b = rows[k][kind];
      if (a.state !== "scored" || b.state !== "scored") continue;
      for (const x of b.values) {
        const before = a.values.find((y) => y.label === x.label);
        if (before) x.delta = Math.round((x.value - before.value) * 10) / 10;
      }
    }
  return rows;
}

/** A measure in words, for the history and for screen readers. */
export function measureWords(kind: "design" | "sharks", m: Measure): string {
  const name = kind === "design" ? "Design scores" : "Sharks";
  if (m.state === "scored") return `${name}: ${m.values.map((v) => `${kind === "design" ? v.label.toLowerCase() + " " : ""}${v.value}/${v.max}`).join(", ")}`;
  if (m.state === "from") return `${name}: verdict from version ${m.version}`;
  if (m.state === "pending") return kind === "design" ? "Design scores: pending" : "Sharks: not judged yet";
  return `${name}: not recorded`;
}
