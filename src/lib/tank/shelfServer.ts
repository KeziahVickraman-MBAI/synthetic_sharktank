// Stage 4b on the server: measure every idea against the hand-checked product shelf
// (config/tank/shelf.ts, maths in shelf.ts). Runs after the novelty measurement.
//
// 1. Describe: each idea needs the six shelf fields. A live run asks a model once for all ideas
//    that lack them (prompts/tank_normalise); a sample run uses the hand-written fields
//    (demo/shelfFields.ts). Ideas in an industry with no shelf are not described at all.
// 2. Embed: every field text, shelf and ideas alike, with the semantic model. The shelf's yardstick
//    was set with that model, so there is NO word-based fallback: a number on another scale would
//    look comparable and not be.
// 3. If the engine is off, a sample run copies the dated measurement (demo/shelfMeasured.ts) for
//    the scripted ideas; a live run leaves the shelf unmeasured and says why.
import "server-only";
import { z } from "zod";
import { hasShelf, SHELF, SHELF_INDUSTRIES } from "../../../config/tank/shelf";
import { backendHealth, embedTexts } from "./backend";
import { sampleShelfFields } from "./demo/shelfFields";
import { SAMPLE_SHELF_ENGINE, SAMPLE_SHELF_FIELD_REFERENCE, SAMPLE_SHELF_MEASURED_ON, SAMPLE_SHELF_POINTS, SAMPLE_SHELF_REFERENCE } from "./demo/shelfMeasured";
import { ideaPromptText } from "./ideas";
import { callModel, pickProvider, TankLLMError } from "./llm";
import { textHash } from "./novelty";
import { QUICK } from "./speed";
import { computeShelf, fieldText, shelfTexts, type ShelfIdea } from "./shelf";
import { getTank, logTankEvent, mutateTank } from "./store";
import { ideaText, SHELF_FIELDS, type Idea, type ShelfFields, type ShelfPoint, type ShelfState, type TankSession } from "./types";

export const COVERED = new Set<string>(SHELF_INDUSTRIES);
const FIELD = z.string().min(1).max(200);
export const NormaliseOutput = z.object({
  ideas: z.array(z.object({ id: z.string(), where_it_lives: FIELD, form: FIELD, input: FIELD, output: FIELD, ai_job: FIELD, revenue: FIELD })),
});

// Shelf field vectors barely change: keep them per engine for the life of the server.
const g = globalThis as typeof globalThis & { __tankShelfVectors?: Map<string, Map<string, number[]>>; __tankShelfQueues?: Map<string, Promise<unknown>> };
const cache = (g.__tankShelfVectors ??= new Map());
const queues = (g.__tankShelfQueues ??= new Map());

function inTurn<T>(id: string, work: () => Promise<T>): Promise<T> {
  const run = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(work);
  queues.set(id, run);
  return run.finally(() => {
    if (queues.get(id) === run) queues.delete(id);
  });
}

const pick = (x: Record<string, string>): ShelfFields => Object.fromEntries(SHELF_FIELDS.map((f) => [f, x[f].trim()])) as ShelfFields;
const fresh = (i: Idea) => !!i.shelf_fields && i.shelf_fields_hash === textHash(ideaText(i));
const needsShelf = (i: Idea) => hasShelf(i.industry);

/** The six fields for every idea in a covered industry, by idea id. Missing = could not be described. */
async function describe(s: TankSession): Promise<Map<string, ShelfFields>> {
  const out = new Map<string, ShelfFields>();
  const todo: Idea[] = [];
  for (const i of s.ideas.filter(needsShelf)) {
    if (fresh(i)) out.set(i.id, i.shelf_fields!);
    else if (s.mode === "demo") {
      const f = sampleShelfFields(i.name);
      if (f) out.set(i.id, f);
    } else todo.push(i);
  }
  if (!todo.length) return out;
  try {
    const provider = await pickProvider(s.mode);
    const res = await callModel({
      sessionId: s.id,
      mode: s.mode,
      provider,
      stage: "novelty:shelf",
      promptId: "tank_normalise",
      vars: { ideas: todo.map((i) => `ID: ${i.id}\n${ideaPromptText(i)}`).join("\n\n") },
      schema: NormaliseOutput,
      check: (d) => {
        const ids = new Set(d.ideas.map((x) => x.id));
        const missing = todo.filter((i) => !ids.has(i.id)).map((i) => i.id);
        return missing.length ? `Describe every idea. Missing ids: ${missing.join(", ")}` : null;
      },
      demo: () => ({ ideas: todo.flatMap((i) => (sampleShelfFields(i.name) ? [{ id: i.id, ...sampleShelfFields(i.name)! }] : [])) }),
      meta: { ideas: todo.length },
      effort: QUICK,
    });
    for (const x of res.data.ideas) if (todo.some((i) => i.id === x.id)) out.set(x.id, pick(x));
  } catch (e) {
    if (!(e instanceof TankLLMError)) throw e;
    // The ideas stay undescribed; the panel says the shelf check could not run.
  }
  return out;
}

/** Vectors for every text, from the semantic model only. Null when it is not running. */
export async function vectorsFor(texts: string[]): Promise<{ engine: string; vec: (t: string) => number[] } | null> {
  const health = await backendHealth();
  if (!health?.embed_engine) return null;
  const known = cache.get(health.embed_engine) ?? new Map<string, number[]>();
  const need = texts.filter((t) => !known.has(t));
  if (need.length) {
    const ans = await embedTexts(need);
    if (!ans || ans.vectors.length !== need.length) return null;
    const store = cache.get(ans.engine) ?? new Map<string, number[]>();
    need.forEach((t, k) => store.set(t, ans.vectors[k]));
    cache.set(ans.engine, store);
    if (ans.engine !== health.embed_engine) return vectorsFor(texts); // the model changed under us: start again with the new one
  }
  const store = cache.get(health.embed_engine)!;
  return { engine: health.embed_engine, vec: (t) => store.get(fieldText(t))! };
}

/** The dated sample measurement, for the scripted ideas only. Null when no idea matches. */
function sampleCopy(s: TankSession, fields: Map<string, ShelfFields>): ShelfState | null {
  const points: Record<string, ShelfPoint> = {};
  for (const i of s.ideas) {
    if (!needsShelf(i)) points[i.id] = { covered: false, nearest: null, dist: null, index: null, fields: null };
    else if (fields.has(i.id) && SAMPLE_SHELF_POINTS[i.name]) points[i.id] = { covered: true, ...SAMPLE_SHELF_POINTS[i.name] };
  }
  if (!Object.values(points).some((p) => p.covered)) return null;
  return { engine: SAMPLE_SHELF_ENGINE, computed_at: new Date().toISOString(), reference: SAMPLE_SHELF_REFERENCE, field_reference: SAMPLE_SHELF_FIELD_REFERENCE, points, measured_on: SAMPLE_SHELF_MEASURED_ON };
}

/** POST /api/tank/shelf: describe any idea that needs it, then recompute `session.shelf`. */
export function measureShelf(id: string): Promise<TankSession> {
  return inTurn(id, async () => {
    const s = await getTank(id);
    if (!s.ideas.length) return s;
    const fields = await describe(s); // slow work, outside mutateTank
    const ideas: ShelfIdea[] = s.ideas.filter((i) => !needsShelf(i) || fields.has(i.id)).map((i) => ({ id: i.id, industry: i.industry, fields: fields.get(i.id) ?? null }));
    const texts = shelfTexts(SHELF, ideas.filter((i) => i.fields) as { fields: ShelfFields }[]);
    const v = await vectorsFor(texts);
    const state = v ? computeShelf(ideas, SHELF, COVERED, v.vec, v.engine) : s.mode === "demo" ? sampleCopy(s, fields) : null;
    const hashes = new Map(s.ideas.map((i) => [i.id, textHash(ideaText(i))]));

    return mutateTank(id, (now) => {
      for (const i of now.ideas) {
        // Only keep fields written for the version that is there now.
        if (fields.has(i.id) && hashes.get(i.id) === textHash(ideaText(i))) {
          i.shelf_fields = fields.get(i.id)!;
          i.shelf_fields_hash = hashes.get(i.id)!;
        }
      }
      if (!state) {
        logTankEvent(now, "shelf_unmeasured", { reason: "embedding engine not running", ideas: ideas.length });
        return;
      }
      // Drop points for ideas that changed or left while we worked.
      state.points = Object.fromEntries(Object.entries(state.points).filter(([k]) => now.ideas.some((i) => i.id === k && hashes.get(k) === textHash(ideaText(i)))));
      now.shelf = state;
      const pts = Object.values(state.points);
      logTankEvent(now, "shelf_measured", {
        engine: state.engine,
        measured_on: state.measured_on ?? null,
        reference: state.reference,
        covered: pts.filter((p) => p.covered).length,
        uncovered: pts.filter((p) => !p.covered).length,
        undescribed: now.ideas.filter((i) => needsShelf(i) && !state.points[i.id]).length,
      });
    });
  });
}
