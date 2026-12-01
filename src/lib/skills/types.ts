// Skill Sweeper and build-skill export: shared types.
export type Stage = 1 | 2 | 3 | 4 | 5 | 6;

export interface Need {
  id: string;
  stage: Stage;
  name: string;
  keywords: string[];
  source: "default" | "shark" | "trait" | "user";
}

/** One public skill, from the cached index or a live GitHub sweep. Metadata only, never the skill body. */
export interface SkillEntry {
  name: string;
  description: string;
  repo_url: string;
  skill_path: string;
  official: boolean;
  stars: number;
  last_updated: string; // YYYY-MM-DD
  licence: string;
  has_scripts: boolean | "unknown";
  tags: string[];
  verified_by_team: boolean;
}

export interface Candidate extends SkillEntry {
  score: number;
}

export type Decision = "skill" | "build_skill" | "expert" | "dropped";
export interface NeedDecision {
  need_id: string;
  decision: Decision;
  skill: string | null; // skill name
  skill_url?: string | null; // source link, to tell same-named skills apart
}

export type SweepMode = "cached" | "live" | "live_fallback" | "skipped";

export interface SweepBlock {
  mode: SweepMode;
  index_version: string;
  needs_generated: { id: string; stage: Stage; name: string; source: Need["source"] }[];
  needs_edits: { action: "removed" | "added" | "renamed"; need_id: string; value: string }[];
  results: { need_id: string; candidates: string[]; gap: boolean }[];
  decisions: NeedDecision[];
  confirmed_at: string | null;
  // Internal (also exported): the current need list and ranked candidate metadata, so the
  // Skill Map can be shown again after a reload. Never raw SKILL.md bodies or request data.
  needs: Need[];
  candidates: Record<string, Candidate[]>;
  searched_at: string | null;
}

export interface ExportBlock {
  slug: string;
  name_edited: boolean;
  description_edited: boolean;
  files: string[];
  format: "zip" | "md" | "clipboard";
  exported_at: string;
  build_skill_md: string;
}

export const sourceUrl = (e: SkillEntry) => `${e.repo_url.replace(/\/$/, "")}/tree/HEAD/${e.skill_path}`;
