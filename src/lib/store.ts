// Local JSON storage. Sessions: data/sessions/<id>.json. Run log: data/runlog.jsonl
import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { Session, PathId } from "./schemas";
import { activeModules, TECHNIQUE } from "../../config/modules";

// Locally: ./data. On Vercel the project folder is read-only, so we fall back to
// /tmp, which is writable but TEMPORARY (wiped when the server instance recycles,
// and not shared between instances). Override with DATA_DIR if needed.
const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/shark-tank-data" : path.join(process.cwd(), "data"));
const SESSIONS_DIR = path.join(DATA_DIR, "sessions");
export const RUNLOG_FILE = path.join(DATA_DIR, "runlog.jsonl");
export const EPHEMERAL_STORAGE = !process.env.DATA_DIR && !!process.env.VERCEL;

// Created on first use (not at import time), so a storage problem becomes a
// readable error message instead of crashing the whole route.
function ensureDirs() {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

export const newId = (prefix: string) =>
  `${prefix}_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${crypto
    .randomBytes(3)
    .toString("hex")}`;

const sessionFile = (id: string) => {
  if (!/^[\w-]+$/.test(id)) throw new Error("Invalid session id");
  return path.join(SESSIONS_DIR, `${id}.json`);
};

export function createSession(pathId: PathId): Session {
  ensureDirs();
  const s: Session = {
    id: newId("s"),
    created_at: new Date().toISOString(),
    path: pathId,
    intake: {
      turns: [],
      pending_question: null,
      finished: false,
      has_own_idea: null,
      own_idea_text: "",
      summary: "",
      summary_confirmed: false,
    },
    discover: null,
    define: null,
    baseline: null,
    ideas: [],
    prompt_versions_used: {},
    mock: process.env.MOCK_AI === "true" || !process.env.ANTHROPIC_API_KEY,
    modules: activeModules(),
    technique: TECHNIQUE,
  };
  saveSession(s);
  return s;
}

export function getSession(id: string): Session {
  const f = sessionFile(id);
  if (!fs.existsSync(f)) throw new Error(`Session ${id} not found`);
  return JSON.parse(fs.readFileSync(f, "utf8"));
}

export function saveSession(s: Session) {
  ensureDirs();
  fs.writeFileSync(sessionFile(s.id), JSON.stringify(s, null, 2));
}

export function listSessions(): {
  id: string;
  path: PathId;
  created_at: string;
  ideas: number;
  mock: boolean;
  modules: string[] | null;
}[] {
  ensureDirs();
  return fs
    .readdirSync(SESSIONS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const s: Session = JSON.parse(fs.readFileSync(path.join(SESSIONS_DIR, f), "utf8"));
      return { id: s.id, path: s.path, created_at: s.created_at, ideas: s.ideas.filter((i) => !i.deleted).length, mock: !!s.mock, modules: s.modules ?? null };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function appendRunLog(entry: object) {
  ensureDirs();
  fs.appendFileSync(RUNLOG_FILE, JSON.stringify(entry) + "\n");
}

export function readRunLog(sessionId?: string): Record<string, unknown>[] {
  if (!fs.existsSync(RUNLOG_FILE)) return [];
  return fs
    .readFileSync(RUNLOG_FILE, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((e) => !sessionId || e.session_id === sessionId)
    .reverse();
}
