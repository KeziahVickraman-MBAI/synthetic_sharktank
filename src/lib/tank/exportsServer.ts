// Gathers what the pure builders in exports.ts need (prompt files, the Shark profiles, the run log)
// and nothing else. Server only. Every export passes through redact(): no key, token, outside
// file path or environment value leaves this file.
import "server-only";
import fs from "fs";
import path from "path";
import { frameworksText } from "../../../config/tank/frameworks";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { activeVersion } from "../prompts";
import { readRunLog } from "../store";
import { UserError } from "./errors";
import { bmcHtml, bmcModel } from "./bmc";
import { callsExport, exportFile, redact, redactDeep, reportMarkdown, sessionExport, skillMarkdown, treeExport, type ExportKind, type PromptText, type RunCall } from "./exports";
import { personaText } from "./sharks";
import type { TankSession } from "./types";

const PROMPTS_DIR = path.join(process.cwd(), "prompts");

/** The values of any secret-looking environment variable, so they can be removed from an export if they ever got in. Never returned or logged. */
function secretValues(): string[] {
  return Object.entries(process.env)
    .filter(([name, value]) => /KEY|TOKEN|SECRET|PASSWORD/i.test(name) && (value?.trim().length ?? 0) >= 8)
    .map(([, value]) => value!.trim());
}

/** Same layout as src/lib/prompts.ts, but for a named version. Null when the file is not there. */
function readPrompt(id: string, version: string): PromptText | null {
  const file = path.join(PROMPTS_DIR, `${id}.v${version}.md`);
  if (!/^[\w]+$/.test(id) || !/^\d+\.\d+$/.test(version) || !fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, "utf8");
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n/);
  const description = fm?.[1].match(/^description:\s*(.*)$/m)?.[1];
  const body = fm ? raw.slice(fm[0].length) : raw;
  const [system, user = ""] = body.split("=== USER ===");
  return { id, version, system: system.replace("=== SYSTEM ===", "").trim(), user: user.trim(), description };
}

/** Every tank_* prompt that exists, at the version this session used, or else the active version. A missing file is skipped. */
export function gatherPrompts(s: TankSession): PromptText[] {
  let files: string[] = [];
  try {
    files = fs.readdirSync(PROMPTS_DIR);
  } catch {
    return [];
  }
  const ids = [...new Set(files.map((f) => f.match(/^(tank_\w+)\.v\d+\.\d+\.md$/)?.[1]).filter((x): x is string => !!x))].sort();
  return ids.flatMap((id) => {
    try {
      const used = s.prompt_versions_used[id];
      return [(used && readPrompt(id, used)) || readPrompt(id, activeVersion(id))].filter((p): p is PromptText => !!p);
    } catch {
      return [];
    }
  });
}

function gatherPersonas() {
  return TANK_SHARKS.flatMap((sh) => {
    try {
      return [{ id: sh.id, name: sh.name, role: sh.role, text: personaText(sh.id) }];
    } catch {
      return [];
    }
  });
}

/** This session's model calls, oldest first. */
export async function gatherCalls(sessionId: string): Promise<RunCall[]> {
  return ((await readRunLog(sessionId)) as unknown as RunCall[]).reverse();
}

export async function buildExport(s: TankSession, kind: ExportKind): Promise<{ body: string; filename: string; contentType: string }> {
  const now = new Date().toISOString();
  const secrets = secretValues();
  const json = (value: unknown) => JSON.stringify(redactDeep(value, secrets), null, 2);
  let body: string;
  switch (kind) {
    case "report":
    case "report_md":
      if (!s.panel) throw new UserError("There is no report yet. Let the Sharks judge your shortlist first.");
      body = redact(reportMarkdown(s, now), secrets);
      break;
    case "skill":
      body = redact(skillMarkdown(s, { prompts: gatherPrompts(s), frameworks: frameworksText(), personas: gatherPersonas(), now }), secrets);
      break;
    case "session":
      body = json(sessionExport(s, now));
      break;
    case "calls":
      body = json(callsExport(s.id, await gatherCalls(s.id), now));
      break;
    case "bmc": {
      const m = bmcModel(s);
      if (!m) throw new UserError("There is no canvas yet. Keep at least one idea first.");
      body = redact(bmcHtml(m, now), secrets);
      break;
    }
    case "tree":
      body = json(treeExport(s, now));
      break;
  }
  return { body, ...exportFile(s, kind) };
}
