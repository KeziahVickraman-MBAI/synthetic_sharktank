// Draws Plan-stage diagrams with the vendored Archify renderers (vendor/archify, Apache-2.0).
// Each renderer is a small Node script: JSON description in, one self-contained interactive HTML
// page out. Pages are cached by the hash of their description, so a plan is only drawn once.
import "server-only";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

export const ARCHIFY_TYPES = ["tree", "timeline", "workflow", "architecture"] as const;
export type ArchifyType = (typeof ARCHIFY_TYPES)[number];

/** A diagram description in Archify's JSON format (see vendor/archify/schemas/<type>.schema.json). */
export type ArchifyDiagram = { schema_version: number; diagram_type: ArchifyType; meta: Record<string, unknown> } & Record<string, unknown>;

export class ArchifyError extends Error {}

const ROOT = path.join(process.cwd(), "vendor", "archify");
const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? path.join(os.tmpdir(), "shark-tank-data") : path.join(process.cwd(), "data"));
const CACHE = path.join(DATA_DIR, "cache", "archify");
const running = new Map<string, Promise<string>>();

const hashOf = (d: ArchifyDiagram) => createHash("sha256").update(JSON.stringify(d)).digest("hex").slice(0, 24);

function run(script: string, input: string, output: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      [script, input, output],
      // "standard" keeps the strict checks but allows the denser layouts a generated plan can need.
      { cwd: path.dirname(output), timeout: 30_000, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, ARCHIFY_QUALITY_PROFILE: "standard", NODE_NO_WARNINGS: "1" } },
      (err, _stdout, stderr) => {
        if (!err) return resolve();
        // Archify prints one plain reason per failed check; keep the first few for the error.
        const reason = String(stderr || err.message).split("\n").filter((l) => l.trim()).slice(0, 4).join(" ");
        reject(new ArchifyError(`The plan diagram could not be drawn: ${reason.slice(0, 600)}`));
      },
    );
  });
}

/** The interactive HTML page for one diagram. */
export async function renderArchify(diagram: ArchifyDiagram): Promise<string> {
  const type = diagram.diagram_type;
  if (!(ARCHIFY_TYPES as readonly string[]).includes(type)) throw new ArchifyError(`Unknown diagram type: ${String(type)}`);
  const hash = hashOf(diagram);
  const cached = path.join(CACHE, `${type}-${hash}.html`);
  try {
    return await fs.readFile(cached, "utf8");
  } catch {
    // not drawn yet
  }
  const inFlight = running.get(hash);
  if (inFlight) return inFlight;

  const job = (async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "archify-"));
    try {
      const input = path.join(dir, "diagram.json");
      const output = path.join(dir, "diagram.html");
      await fs.writeFile(input, JSON.stringify({ ...diagram, meta: { ...diagram.meta, output: "diagram.html" } }));
      await run(path.join(ROOT, "renderers", type, `render-${type}.mjs`), input, output);
      const html = await fs.readFile(output, "utf8");
      await fs.mkdir(CACHE, { recursive: true }).catch(() => {});
      await fs.writeFile(cached, html).catch(() => {}); // a read-only disk only costs a re-draw
      return html;
    } finally {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  })();
  running.set(hash, job);
  try {
    return await job;
  } finally {
    running.delete(hash);
  }
}
