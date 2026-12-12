import { textHash } from "./novelty";
import { readPanel } from "./panel";
import { ideaText, type Idea, type TankSession } from "./types";

export interface PracticalityEstimate { score: number; reason: string; input: string; model: string; sample: boolean; at: string }
export const practicalityKey = (s: TankSession, i: Idea) => textHash(JSON.stringify([ideaText(i), i.dimensions, i.materials, s.brief?.budget, s.brief?.constraints, s.profile]));
export function estimateFor(s: TankSession, idea: Idea) {
  const e = idea.practicality;
  return e?.input === practicalityKey(s, idea) ? e : null;
}
export function sharkPracticality(s: TankSession, idea: Idea): number | null {
  const panel = readPanel(s);
  if (!idea.shortlisted || !panel || (idea.earlier ?? []).some(v => v.replaced_at > panel.created_at)) return null;
  const row = panel.ranking.find(r => r.idea_id === idea.id);
  return row ? Math.round((row.lens.viability + row.lens.feasibility) * 5) : null;
}
export const quadrant = (novelty: number, practicality: number) => novelty >= 50
  ? practicality >= 50 ? "Build this" : "Moonshot: worth showcasing"
  : practicality >= 50 ? "Safe bet" : "Skip";
export function matrixRows(s: TankSession) {
  return s.ideas.map(idea => {
    const estimate = estimateFor(s, idea);
    const shark = sharkPracticality(s, idea);
    const novelty = s.novelty?.points[idea.id]?.index ?? null;
    const practicality = shark ?? estimate?.score ?? null;
    return { idea, novelty, estimate, shark, practicality, label: shark !== null ? "Shark score" : "AI estimate", box: novelty !== null && practicality !== null ? quadrant(novelty, practicality) : null };
  });
}
export const moonshots = (s: TankSession) => matrixRows(s).filter(r => r.idea.set !== "baseline" && r.novelty !== null && r.novelty >= 50 && (r.box === "Moonshot: worth showcasing" || (r.estimate && r.estimate.score < 50)));
export const matrixMovement = (s: TankSession) => matrixRows(s).filter(r => r.shark !== null && r.estimate).map(r => ({ idea_id: r.idea.id, name: r.idea.name, novelty: r.novelty, estimate: r.estimate!.score, shark: r.shark!, delta: r.shark! - r.estimate!.score }));

// Written examples, not a model prediction. These are deliberately independent of novelty.
const SAMPLE: Record<string, [number, string]> = {
  "Doc Slip": [72, "A small recorder is plausible at the target price; medical instruction accuracy needs testing."],
  "Holdfast": [78, "Simple controls and a vibration motor fit a small enclosure; test battery life."],
  "Lockgate": [42, "Reliable person detection and door-frame installation stretch the build limits."],
  "Switchyard": [38, "Offline speaker identification and calendar routing stretch the compute budget."],
  "Beadline": [68, "A light bar is straightforward; multi-speaker recognition needs a prototype."],
  "Bagcast": [62, "E-ink and NFC are available, but setup and integration add cost."],
  "Inklight": [35, "A compact moving light display requires custom optics and child-safe mechanics."],
  "Quillo": [64, "A pen and small audio module fit the brief; handwriting recognition needs testing."],
  "Bobmark": [58, "Simple moving markers are buildable, with child-safe durability still to validate."],
  "Stepline": [66, "A compact light strip is feasible; recognition and setup need testing."],
  "Scenedial": [41, "Context-sensitive translation and scene recognition stretch the compute budget."],
  "Talkspan": [44, "Reliable translation in a compact device is constrained by latency and compute."],
};
export function samplePracticality(i: Idea): { score: number; reason: string } {
  const pair = SAMPLE[i.name] ?? (i.set === "baseline" ? [80, "Familiar components and a conventional form; costs and reliability still need validation."] as const : [55, "Scripted mid-range estimate: the concept needs cost and component validation against the brief."] as const);
  return { score: pair[0], reason: pair[1] };
}
