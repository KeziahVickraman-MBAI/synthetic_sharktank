// Loads versioned prompt files from /prompts.
//
// File naming:  <promptId>.v<major>.<minor>.md   e.g. mutate_generate.v1.0.md
// The highest version is used unless prompts/active.json pins one:
//   { "mutate_generate": "1.0" }
//
// File layout:
//   ---
//   id: mutate_generate
//   version: 1.0
//   ...other metadata...
//   ---
//   === SYSTEM ===
//   ...system prompt...
//   === USER ===
//   ...user prompt with {{variables}}...
import fs from "fs";
import path from "path";

const PROMPTS_DIR = path.join(process.cwd(), "prompts");

export interface PromptFile {
  id: string;
  version: string;
  file: string;
  meta: Record<string, string>;
  system: string;
  user: string;
}

function compareVersions(a: string, b: string) {
  const [a1, a2] = a.split(".").map(Number);
  const [b1, b2] = b.split(".").map(Number);
  return a1 - b1 || (a2 ?? 0) - (b2 ?? 0);
}

function listVersions(promptId: string): string[] {
  const re = new RegExp(`^${promptId}\\.v(\\d+\\.\\d+)\\.md$`);
  return fs
    .readdirSync(PROMPTS_DIR)
    .map((f) => f.match(re)?.[1])
    .filter((v): v is string => Boolean(v))
    .sort(compareVersions);
}

function pinnedVersions(): Record<string, string> {
  const p = path.join(PROMPTS_DIR, "active.json");
  if (!fs.existsSync(p)) return {};
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

export function activeVersion(promptId: string): string {
  const pinned = pinnedVersions()[promptId];
  if (pinned) return pinned;
  const versions = listVersions(promptId);
  if (versions.length === 0) throw new Error(`No prompt file found for "${promptId}"`);
  return versions[versions.length - 1];
}

export function loadPrompt(promptId: string): PromptFile {
  const version = activeVersion(promptId);
  const file = `${promptId}.v${version}.md`;
  const raw = fs.readFileSync(path.join(PROMPTS_DIR, file), "utf8");

  const fm = raw.match(/^---\n([\s\S]*?)\n---\n/);
  const meta: Record<string, string> = {};
  for (const line of (fm?.[1] ?? "").split("\n")) {
    const m = line.match(/^(\w+):\s*(.*)$/);
    if (m) meta[m[1]] = m[2];
  }
  const body = fm ? raw.slice(fm[0].length) : raw;
  const system = body.split("=== USER ===")[0].replace("=== SYSTEM ===", "").trim();
  const user = (body.split("=== USER ===")[1] ?? "").trim();

  return { id: promptId, version, file, meta, system, user };
}

export function render(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in vars)) throw new Error(`Prompt variable {{${key}}} was not provided`);
    return vars[key];
  });
}

/** All prompt ids with their active version, for the UI footer. */
export function allActiveVersions(): Record<string, string> {
  const ids = new Set(
    fs
      .readdirSync(PROMPTS_DIR)
      .map((f) => f.match(/^(\w+)\.v\d+\.\d+\.md$/)?.[1])
      .filter((x): x is string => Boolean(x)),
  );
  const out: Record<string, string> = {};
  for (const id of [...ids].sort()) out[id] = activeVersion(id);
  return out;
}
