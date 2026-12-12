// Pure helpers for the generation and tree engine: choosing the seeds of the Idea Tree, the
// forced analogy domains and the wild twists. No I/O and no "server-only", so tests can load it.
import type { AnalogyDomain } from "../../../config/tank/analogy-domains";
import type { Twist } from "../../../config/tank/twists";
import { PROVIDER_IDS, platformIdeas, type Idea, type TankSession } from "./types";

export type Rng = () => number;
export const SEED_COUNT = 3;

/** Fisher-Yates shuffle on a copy. */
export function shuffled<T>(list: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The ideas to plant as seeds: from every model lane that has platform ideas, the one with the
 * highest novelty index (its first idea while novelty is not measured). When fewer lanes than
 * `want` have ideas (one lane: its top three), the remaining places go to the next most novel ideas.
 */
export function pickSeeds(s: TankSession, want = SEED_COUNT): Idea[] {
  const pool = platformIdeas(s);
  const index = (i: Idea) => s.novelty?.points[i.id]?.index ?? -1;
  // Most novel first; ties (and unmeasured ideas) keep the order they were generated in.
  const ranked = pool.map((idea, at) => ({ idea, at })).sort((a, b) => index(b.idea) - index(a.idea) || a.at - b.at).map((x) => x.idea);
  const seeds: Idea[] = [];
  for (const provider of PROVIDER_IDS) {
    const top = ranked.find((i) => i.provider === provider);
    if (top && seeds.length < want) seeds.push(top);
  }
  for (const idea of ranked) {
    if (seeds.length >= want) break;
    if (!seeds.includes(idea)) seeds.push(idea);
  }
  return seeds;
}

/** Plant the seeds if nothing is planted yet. Returns the ideas it planted ([] when there was nothing to do). */
export function plantSeeds(s: TankSession): Idea[] {
  if (s.ideas.some((i) => i.planted)) return [];
  const seeds = pickSeeds(s);
  for (const idea of seeds) {
    idea.planted = true;
    idea.seed = true;
  }
  return seeds;
}

/** Domain names already forced on a run in this session. */
export const usedDomains = (s: TankSession, except?: { provider: string; set: string }) =>
  s.runs.filter((r) => !(except && r.provider === except.provider && r.set === except.set)).flatMap((r) => r.analogy_domains);

/** `n` different domains (or any named items: forms, signals) at random, avoiding the ones already used (as far as the pool allows). */
export function pickDomains<T extends Pick<AnalogyDomain, "name">>(pool: readonly T[], used: readonly string[], n = 3, rng: Rng = Math.random): T[] {
  const taken = new Set(used.map((u) => u.toLowerCase()));
  const fresh = shuffled(pool.filter((d) => !taken.has(d.name.toLowerCase())), rng);
  const stale = shuffled(pool.filter((d) => taken.has(d.name.toLowerCase())), rng);
  return [...fresh, ...stale].slice(0, n);
}

/** Twist texts already used by a mutation in this session. */
export const usedTwists = (s: TankSession) => s.ideas.filter((i) => i.op === "mutate" && i.instruction).map((i) => i.instruction as string);

/** One twist at random, preferring twists not yet used in this session and, among those, any in `prefer`. */
export function pickTwist(pool: readonly Twist[], used: readonly string[], rng: Rng = Math.random, prefer: readonly string[] = []): Twist {
  const fresh = pool.filter((t) => !used.includes(t.text));
  const preferred = pool.filter((t) => prefer.includes(t.id));
  const from = [preferred.filter((t) => fresh.includes(t)), preferred, fresh, [...pool]].find((list) => list.length > 0)!;
  return from[Math.floor(rng() * from.length) % from.length];
}
