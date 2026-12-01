// The cached skill index (config/skills-index.json), validated entry by entry.
// Malformed entries are skipped with a console warning, never crash the sweep.
import { z } from "zod";
import raw from "../../../config/skills-index.json";
import type { SkillEntry } from "./types";

const Entry = z.object({
  name: z.string().min(1),
  description: z.string(),
  repo_url: z.string().url(),
  skill_path: z.string(),
  official: z.boolean(),
  stars: z.number(),
  last_updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  licence: z.string(),
  has_scripts: z.union([z.boolean(), z.literal("unknown")]),
  tags: z.array(z.string()),
  verified_by_team: z.boolean(),
});

export const INDEX_VERSION: string = (raw as { updated?: string }).updated ?? "unknown";

export const INDEX: SkillEntry[] = ((raw as { entries?: unknown[] }).entries ?? []).flatMap((e, i) => {
  const r = Entry.safeParse(e);
  if (!r.success) {
    console.warn(`skills-index.json: skipping malformed entry #${i}`);
    return [];
  }
  return [r.data];
});
