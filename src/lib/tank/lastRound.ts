// "Your last round": when the Sharks judge again, each one starts from its own last scores for every
// option it judged before, instead of from the middle of the scale. For an idea reworked since then
// it also sees the suggestion it made and whether the new version applied it, so a change that
// answers a Shark's point raises the lens it was about, and an unchanged idea keeps its scores.
// That is how the rework loop climbs: Improve -> Judge again -> Improve. Pure: safe on the server,
// in the browser and in tests. Used by the live prompt (tank_shark 2.3, {{last_round}}) and by the
// sample Sharks (src/lib/tank/demo/panel.ts).
import { CONTRARIAN_ID, lensLabel, readPanel } from "./panel";
import { reworkedSince } from "./rework";
import { LENS_IDS, type Idea, type LensId, type TankSession } from "./types";

export interface LastRound {
  /** The Shark's own scores for this idea last time. */
  scores: Record<LensId, number>;
  penalty: number;
  stance: "in" | "out";
  suggestion: string | null;
  /** The lens the suggestion was about: the Shark's lowest last time. */
  target: LensId;
  /** The idea has a newer version than the one judged. */
  changed: boolean;
  /** A newer version says it applied this Shark's suggestion. */
  applied: boolean;
  /** The newer version's own sentence on what changed. */
  change: string | null;
  /** The name the Shark judged last time. */
  was: string;
}

/** For each option, this Shark's last round on it (null: not judged before, or judged by another panel shape). */
export function lastRounds(s: TankSession, sharkId: string, options: readonly Idea[]): (LastRound | null)[] {
  const panel = readPanel(s);
  if (!panel) return options.map(() => null);
  const since = Date.parse(panel.created_at);
  return options.map((idea) => {
    const e = panel.evaluations.find((x) => x.shark_id === sharkId && x.idea_id === idea.id);
    if (!e) return null;
    const changed = reworkedSince(idea, panel.created_at);
    const later = (idea.earlier ?? []).filter((v) => Date.parse(v.replaced_at) > since);
    // The version the Shark saw is the first one replaced after the panel, if any.
    const was = later[0]?.name ?? idea.name;
    const target = [...LENS_IDS].sort((a, b) => e.scores[a] - e.scores[b])[0];
    return {
      scores: { ...e.scores },
      penalty: e.generic_penalty,
      stance: e.stance,
      suggestion: e.suggestion?.trim() || null,
      target,
      changed,
      applied: changed && later.some((v) => v.reworked_from === "sharks" && (v.applied ?? []).includes(sharkId)),
      change: changed ? idea.change : null,
      was,
    };
  });
}

const scoreLine = (r: LastRound, contrarian: boolean) =>
  `${LENS_IDS.map((l) => `${lensLabel(l).toLowerCase()} ${r.scores[l]}`).join(", ")}${contrarian ? `, penalty ${r.penalty}` : ""}, ${r.stance}`;

/** The {{last_round}} block of the Shark prompt, or "" when this Shark has judged none of these options. */
export function lastRoundText(s: TankSession, sharkId: string, options: readonly Idea[]): string {
  const rounds = lastRounds(s, sharkId, options);
  if (!rounds.some(Boolean)) return "";
  const contrarian = sharkId === CONTRARIAN_ID;
  const lines = rounds.flatMap((r, k) => {
    if (!r) return [];
    const n = k + 1;
    if (!r.changed) return [`- Option ${n} (${options[k].name}) is unchanged since you scored it: ${scoreLine(r, contrarian)}. Give it the same scores.`];
    const asked = r.suggestion ? ` You suggested: "${r.suggestion}".` : "";
    const did = r.applied ? " The seller says this version applies your suggestion." : r.suggestion ? " The seller did not take up your suggestion this time." : "";
    const what = r.change ? ` What changed: "${r.change}"` : "";
    return [`- Option ${n} (${options[k].name}) is a new version of ${r.was}. Last time you gave it: ${scoreLine(r, contrarian)}.${asked}${did}${what}`];
  });
  return [
    "YOUR LAST ROUND",
    "You have judged some of these options before. Start from your own last scores, not from the middle of the scale:",
    ...lines,
    `For a new version: if the change truly answers your suggestion, raise the lens it was about (usually by 1 to 3 points); raise another lens only if the change clearly helps it; lower a lens only if the change made it worse, and say so in the "_why". Read the option's description to check the change is really there; a claim the description does not back earns nothing.${contrarian ? " Take less off for being generic only if the new version moved away from the obvious product." : ""} Then suggest the next change for your lowest lens, a different one from last time.`,
  ].join("\n");
}
