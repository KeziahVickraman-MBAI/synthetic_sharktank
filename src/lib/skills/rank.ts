// Deterministic ranking of skills per need (no AI).
// keyword in name ×3 + in description ×2 + in tags ×1; then +2 official, +1 updated in the
// last 12 months, +1 stars in the top quarter of this need's matches. Only skills that match
// at least one keyword are candidates. Best score below 3 = gap.
import type { Candidate, Need, SkillEntry } from "./types";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const matches = (text: string, kw: string) => new RegExp(`(^|[^a-z0-9])${escape(kw)}(s|es)?($|[^a-z0-9])`, "i").test(text);

export const GAP_BELOW = 3;
export const SHOW_TOP = 3;

export function rankNeed(need: Need, entries: SkillEntry[], now = new Date()): Candidate[] {
  const yearAgo = new Date(now);
  yearAgo.setFullYear(now.getFullYear() - 1);
  const kws = need.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);

  let list: Candidate[] = entries
    .map((e) => {
      const name = e.name.replace(/[-_]/g, " ");
      const tags = e.tags.join(" ; ");
      const kw = kws.reduce((n, k) => n + (matches(name, k) ? 3 : 0) + (matches(e.description, k) ? 2 : 0) + (matches(tags, k) ? 1 : 0), 0);
      return { ...e, score: kw };
    })
    .filter((c) => c.score > 0);

  // Top quarter by stars among this need's matches.
  const byStars = [...list].sort((a, b) => b.stars - a.stars);
  const topQuarter = new Set(byStars.slice(0, Math.ceil(byStars.length / 4)).filter((c) => c.stars > 0).map((c) => c));
  list = list.map((c) => ({
    ...c,
    score: c.score + (c.official ? 2 : 0) + (new Date(c.last_updated) >= yearAgo ? 1 : 0) + (topQuarter.has(c) ? 1 : 0),
  }));

  // Remove duplicates (same repo and skill name), keeping the higher score.
  const seen = new Map<string, Candidate>();
  for (const c of list) {
    const key = `${c.repo_url.toLowerCase()}|${c.name.toLowerCase()}`;
    if (!seen.has(key) || seen.get(key)!.score < c.score) seen.set(key, c);
  }
  return [...seen.values()].sort((a, b) => b.score - a.score || b.stars - a.stars).slice(0, 12);
}

export const isGap = (ranked: Candidate[]) => !ranked.length || ranked[0].score < GAP_BELOW;

export const PERMISSIVE = /^(MIT|Apache-2\.0|BSD(-\d-Clause)?|0BSD|ISC)$/i;
export const isRecent = (date: string, now = new Date()) => {
  const y = new Date(now);
  y.setFullYear(now.getFullYear() - 1);
  return new Date(date) >= y;
};
export const needsTermsCheck = (licence: string) => /(^|-)(NC|SA)(-|$)|NonCommercial|ShareAlike/i.test(licence);
