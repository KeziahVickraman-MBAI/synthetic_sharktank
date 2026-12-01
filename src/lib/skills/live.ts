// Live GitHub sweep (optional, server only). The token comes from GITHUB_TOKEN and never
// leaves this file: not in responses, logs, sessions or exports.
// For each need: one code search "filename:SKILL.md <up to 3 keywords>" (max 8 searches),
// then for each hit only the SKILL.md frontmatter (name, description) is read; the body is
// discarded. Repo metadata is fetched once per repo. Whole sweep must finish within 15 s.
import "server-only";
import crypto from "crypto";
import { getCached, setCached } from "../store";
import type { Need, SkillEntry } from "./types";

const TOKEN = process.env.GITHUB_TOKEN;
// Test switch: SKILL_SWEEP_FORCE_ERROR=true enables the toggle and makes every live sweep fail,
// to demonstrate the fallback to the cached index.
const FORCE_ERROR = process.env.SKILL_SWEEP_FORCE_ERROR === "true";
export const LIVE_AVAILABLE = !!TOKEN || FORCE_ERROR;
const MAX_SEARCHES = 8;
const HITS_PER_SEARCH = 5;
const BUDGET_MS = 15_000;
const CACHE_MS = 24 * 60 * 60 * 1000;

class LiveError extends Error {}

async function gh(url: string, signal: AbortSignal, raw = false): Promise<unknown> {
  const res = await fetch(url, {
    signal,
    cache: "no-store",
    headers: raw
      ? { Authorization: `Bearer ${TOKEN}` }
      : { Authorization: `Bearer ${TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (res.status === 403 || res.status === 429) throw new LiveError("rate limited");
  if (!res.ok) throw new LiveError(`GitHub returned ${res.status}`);
  return raw ? res.text() : res.json();
}

/** Plain-text, length-capped value from untrusted frontmatter. */
const clean = (v: string | undefined, max: number) =>
  (v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().replace(/^["']|["']$/g, "").slice(0, max);

function readFrontmatter(text: string): { name: string; description: string } | null {
  const m = text.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!m) return null;
  const out: Record<string, string> = {};
  let key = "";
  for (const line of m[1].split("\n")) {
    const k = line.match(/^([\w-]+):\s*(.*)$/);
    if (k) out[(key = k[1])] = k[2];
    else if (key && /^\s/.test(line)) out[key] += " " + line.trim();
  }
  const name = clean(out.name, 64);
  const description = clean(out.description?.replace(/^[>|]-?\s*/, ""), 300);
  return name && description ? { name, description } : null;
}

interface SearchItem {
  path: string;
  repository: { full_name: string };
}

export async function liveSweep(needs: Need[]): Promise<{ entries: SkillEntry[]; at: string; searched: string[] }> {
  if (FORCE_ERROR) throw new LiveError("forced error (SKILL_SWEEP_FORCE_ERROR)");
  if (!TOKEN) throw new LiveError("no token");
  const searchNeeds = needs.slice(0, MAX_SEARCHES);
  const key = crypto.createHash("sha1").update(JSON.stringify(searchNeeds.map((n) => n.keywords.slice(0, 3)))).digest("hex");
  const cached = await getCached<{ entries: SkillEntry[]; at: string; searched: string[] }>(`live:${key}`, CACHE_MS);
  if (cached) return cached;

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), BUDGET_MS);
  try {
    // 1. Code searches, one per need.
    const hits: SearchItem[] = [];
    for (const n of searchNeeds) {
      const q = ["filename:SKILL.md", ...n.keywords.slice(0, 3).map((k) => (k.includes(" ") ? `"${k}"` : k))].join(" ");
      const r = (await gh(`https://api.github.com/search/code?q=${encodeURIComponent(q)}&per_page=${HITS_PER_SEARCH}`, ctl.signal)) as { items?: SearchItem[] };
      hits.push(...(r.items ?? []));
    }
    const unique = [...new Map(hits.map((h) => [`${h.repository.full_name}/${h.path}`, h])).values()];

    // 2. Repo metadata, once per repo.
    const repos = [...new Set(unique.map((h) => h.repository.full_name))];
    const meta = new Map<string, { stars: number; pushed: string; licence: string; branch: string }>();
    await Promise.all(
      repos.map(async (full) => {
        const m = (await gh(`https://api.github.com/repos/${full}`, ctl.signal)) as {
          stargazers_count: number;
          pushed_at: string;
          default_branch: string;
          license?: { spdx_id?: string } | null;
        };
        const spdx = m.license?.spdx_id;
        meta.set(full, { stars: m.stargazers_count, pushed: m.pushed_at.slice(0, 10), licence: !spdx || spdx === "NOASSERTION" ? "Unknown" : spdx, branch: m.default_branch });
      }),
    );

    // 3. Frontmatter only (body discarded) + folder listing for a scripts/ directory.
    const entries = (
      await Promise.all(
        unique.map(async (h): Promise<SkillEntry | null> => {
          const m = meta.get(h.repository.full_name)!;
          const dir = h.path.replace(/\/?SKILL\.md$/i, "");
          const text = (await gh(`https://raw.githubusercontent.com/${h.repository.full_name}/${m.branch}/${h.path}`, ctl.signal, true)) as string;
          const fm = readFrontmatter(text.slice(0, 8000));
          if (!fm) {
            console.warn("live sweep: skipping a SKILL.md with malformed frontmatter");
            return null;
          }
          let has_scripts: SkillEntry["has_scripts"] = "unknown";
          try {
            const list = (await gh(`https://api.github.com/repos/${h.repository.full_name}/contents/${dir}`, ctl.signal)) as { name: string; type: string }[];
            if (Array.isArray(list) && list.some((f) => f.type === "dir" && f.name === "scripts")) has_scripts = true;
          } catch {
            /* stays "unknown" */
          }
          return {
            name: fm.name,
            description: fm.description,
            repo_url: `https://github.com/${h.repository.full_name}`,
            skill_path: dir,
            official: /^anthropics\//i.test(h.repository.full_name),
            stars: m.stars,
            last_updated: m.pushed,
            licence: m.licence,
            has_scripts,
            tags: [],
            verified_by_team: false,
          };
        }),
      )
    ).filter((e): e is SkillEntry => !!e);

    const result = { entries, at: new Date().toISOString(), searched: searchNeeds.map((n) => n.id) };
    await setCached(`live:${key}`, result);
    return result;
  } catch (err) {
    // Never include request details (or the token) in what we report.
    throw new LiveError(err instanceof LiveError ? err.message : ctl.signal.aborted ? "took longer than 15 seconds" : "network error");
  } finally {
    clearTimeout(timer);
  }
}
