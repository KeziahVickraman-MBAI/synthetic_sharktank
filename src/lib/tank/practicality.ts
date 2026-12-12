import { askText, plottedRuns } from "./ask";
import { textHash } from "./novelty";
import { readPanel } from "./panel";
import { ideaText, type AskIdea, type AskModelId, type Idea, type TankSession } from "./types";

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
// ---------- the direct AI chat answers, on the same matrix ----------

/** An answer from "Try a direct AI chat", scored on the same inputs as an idea (it has no size or materials). */
export const askPracticalityKey = (s: TankSession, a: AskIdea) => textHash(JSON.stringify([askText(a), s.brief?.budget, s.brief?.constraints, s.profile]));
export function askEstimateFor(s: TankSession, a: AskIdea) {
  const e = a.practicality;
  return e?.input === askPracticalityKey(s, a) ? e : null;
}
/** Every placed chat answer that still needs an estimate, with the id it is sent under. */
export const askNeeding = (s: TankSession) =>
  plottedRuns(s).flatMap((r) => r.ideas.flatMap((a, k) => (a.x !== null && !askEstimateFor(s, a) ? [{ id: `ask:${r.id}:${k}`, run: r.id, k, answer: a }] : [])));

export interface ChatPoint { key: string; run: string; name: string; model: AskModelId; novelty: number; practicality: number | null; reason: string | null }
/** The chat answers that can be drawn: placed on this session's yardstick, newest run first. */
export const chatPoints = (s: TankSession): ChatPoint[] =>
  [...plottedRuns(s)].reverse().flatMap((r) => r.ideas.flatMap((a, k) => {
    if (a.x === null) return [];
    const e = askEstimateFor(s, a);
    return [{ key: `${r.id}:${k}`, run: r.id, name: a.name, model: r.model, novelty: a.x, practicality: e?.score ?? null, reason: e?.reason ?? null }];
  }));

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((t, x) => t + x, 0) / xs.length) : null);
/** Mean novelty of your ideas against the direct chat answers, per model and overall. */
export function chatVersusIdeas(s: TankSession) {
  const mine = matrixRows(s).filter((r) => r.idea.set === "platform" && r.novelty !== null).map((r) => r.novelty!);
  const chat = chatPoints(s);
  const models = [...new Set(chat.map((c) => c.model))];
  return {
    ideas: avg(mine),
    n_ideas: mine.length,
    chat: avg(chat.map((c) => c.novelty)),
    n_chat: chat.length,
    by_model: models.map((m) => {
      // The model id that answered most recently ("sample" in a sample run), shown beside Claude or GPT.
      const last = [...plottedRuns(s)].reverse().find((r) => r.model === m);
      return { model: m, served: last ? (last.demo ? "sample" : last.served_model) : null, mean: avg(chat.filter((c) => c.model === m).map((c) => c.novelty))!, n: chat.filter((c) => c.model === m).length };
    }),
  };
}

export const moonshots =(s: TankSession) => matrixRows(s).filter(r => r.idea.set !== "baseline" && r.novelty !== null && r.novelty >= 50 && (r.box === "Moonshot: worth showcasing" || (r.estimate && r.estimate.score < 50)));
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
  // The direct AI chat's sample answers: familiar products, built from off-the-shelf parts.
  "Family Voice Recorder": [84, "Off-the-shelf microphone and phone app; transcription accuracy in a noisy flat needs testing."],
  "Smart Family Hub Display": [76, "A standard tablet-class display fits the budget; wall mounting and setup add cost."],
  "AI Reminder Speaker": [82, "A smart-speaker build with known parts; voice separation in a busy home needs testing."],
  "AI Note Pendant": [70, "Small enough to build, but battery life in a wearable is the tightest limit."],
};
/** The scripted estimate for a direct AI chat answer in a sample run. */
export function sampleAskPracticality(a: Pick<AskIdea, "name">): { score: number; reason: string } {
  const pair = SAMPLE[a.name] ?? [78, "Scripted estimate: a familiar product built from known components; costs still need checking."];
  return { score: pair[0], reason: pair[1] };
}
export function samplePracticality(i: Idea): { score: number; reason: string } {
  const pair = SAMPLE[i.name] ?? (i.set === "baseline" ? [80, "Familiar components and a conventional form; costs and reliability still need validation."] as const : [55, "Scripted mid-range estimate: the concept needs cost and component validation against the brief."] as const);
  return { score: pair[0], reason: pair[1] };
}
