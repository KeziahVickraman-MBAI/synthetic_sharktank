// Stage 5 on the server: write, build, repair, refine and resize an idea's 3D model.
//   generate   model writes a shape program -> the CAD engine builds it -> if it cannot be built
//              or is not printable, ONE repair call with the exact errors -> keep the better
//              result -> if nothing builds, a simplified stand-in solid.
//   refine     improve the current program from the printability report and the user's note.
//   set_values save slider values and rebuild.
// Slow work (model calls, builds) happens first; the result is applied inside mutateTank.
import "server-only";
import { backendHealth, BackendOfflineError, buildCad, CadProgramError } from "./backend";
import { demoProgram } from "./demo/shapes";
import { designFacts, DesignReviewOutput, estimateReview, HEADLINE_KEYS, reviewIsCurrent, toReview } from "./designReview";
import { UserError } from "./errors";
import { ideaPromptText } from "./ideas";
import { callModel, pickProvider, TankLLMError } from "./llm";
import { QUICK } from "./speed";
import { clampValues, defaultValues, fallbackProgram, fmt, improveValues, programToOutput, toProgram, validateProgram, type ShapeOutput } from "./shape";
import { getTank, logTankEvent, mutateTank } from "./store";
import { ShapeProgramOutput, type CadBuild, type Idea, type Model3D, type PrintReport, type ProviderId, type ShapeProgram, type TankSession } from "./types";

export const ENGINE_OFF = "The 3D engine is not running. Start it with npm run dev:all.";
const PROMPT = "tank_cad";
const REVIEW_PROMPT = "tank_design_review";

const TASK_WRITE = "Write the shape program for this product. Use its rough size and its form description, and model the one printed piece that best shows the idea.";
const TASK_REPAIR = "Your earlier shape program for this product did not work. Fix every problem listed below and answer with the complete corrected program.";
const TASK_REFINE = "Improve the current shape program for this product so it prints better and matches the product more closely. Keep what already works, and keep the same parameter keys where you can.";
const FIRST_ATTEMPT = "This is the first attempt: there is no earlier program.";

function need(s: TankSession, ideaId: unknown): Idea {
  const idea = s.ideas.find((i) => i.id === ideaId);
  if (!idea) throw new UserError("That idea could not be found. Reload the page and try again.");
  return idea;
}

type Built = { build: CadBuild } | { errors: string[] };

/** Build a program. A program the engine cannot evaluate comes back as its list of errors; an engine that is off still throws. */
async function tryBuild(program: ShapeProgram, values?: Record<string, number>): Promise<Built> {
  try {
    return { build: await buildCad(program, values) };
  } catch (e) {
    if (e instanceof CadProgramError) return { errors: e.errors };
    throw e;
  }
}

/** Higher is better: printable first, then how many of the blocking checks pass, then fewer warnings. */
const score = (r: PrintReport) => (r.printable ? 1000 : 0) + (r.watertight ? 100 : 0) + (r.components === 1 ? 100 : 0) + (r.fits_bed ? 50 : 0) + (r.footprint_mm2 >= 60 ? 50 : 0) - r.warnings.length;

const reportText = (r: PrintReport) =>
  [
    `- Printable as it is: ${r.printable ? "yes" : "no"}`,
    `- Separate pieces: ${r.components} (must be 1)`,
    `- Size: ${r.bbox_mm.map((v) => fmt(Math.round(v))).join(" x ")} mm (must fit 220 x 220 x 250)`,
    `- Flat area on the bed: ${fmt(r.footprint_mm2)} mm2 (at least 60)`,
    `- Surface overhanging by more than 45 degrees: ${fmt(r.overhang_pct)}%`,
    ...(r.warnings.length ? r.warnings.map((w) => `- Warning: ${w}`) : ["- No warnings."]),
  ].join("\n");

interface Written {
  program: ShapeProgram;
  model: string;
  demo: boolean;
  version: string;
}

/** One call to the CAD prompt. `count` goes up once for every answer the model gave. */
async function ask(s: TankSession, idea: Idea, provider: ProviderId, stage: string, task: string, previous: string, demo: () => ShapeOutput, count: { n: number }): Promise<Written> {
  const seen = count.n;
  try {
    const res = await callModel({
      sessionId: s.id,
      mode: s.mode,
      provider,
      stage,
      promptId: PROMPT,
      vars: { task, idea: ideaPromptText(idea), previous },
      schema: ShapeProgramOutput,
      check: (d) => {
        count.n++;
        const problems = validateProgram(toProgram(d));
        return problems.length ? `The shape program has these problems: ${problems.slice(0, 6).join("; ")}.` : null;
      },
      demo,
      meta: { idea_id: idea.id, idea: idea.name },
    });
    return { program: toProgram(res.data), model: res.model, demo: res.demo, version: res.prompt_version };
  } finally {
    if (count.n === seen) count.n++; // an answer that never reached the check still used an attempt
  }
}

// One generate at a time per idea, shared by every caller (the page's housekeeping and a button can ask at once).
const g = globalThis as typeof globalThis & { __tankCadRuns?: Map<string, Promise<TankSession>> };
const runs = (g.__tankCadRuns ??= new Map());

export function generateCad(id: string, ideaId: string, force = false): Promise<TankSession> {
  const key = `${id}:${ideaId}`;
  const running = runs.get(key);
  if (running) return running;
  const run = doGenerate(id, ideaId, force).finally(() => runs.delete(key));
  runs.set(key, run);
  return run;
}

async function doGenerate(id: string, ideaId: string, force: boolean): Promise<TankSession> {
  const s = await getTank(id);
  const idea = need(s, ideaId);
  const had = force ? null : idea.model3d;
  if (had?.report) return s; // already built

  const count = { n: had?.attempts ?? 0 };
  let provider: ProviderId | null = had?.provider ?? null;
  let model = had?.model ?? "";
  let source: Model3D["source"] = had?.source ?? "model";
  let version: string | null = null;
  let candidate: ShapeProgram | null = had?.program ?? null; // written earlier while the engine was off: just build it
  const values = had ? clampValues(had.program, had.values) : undefined;
  let trouble = ""; // why the model's own program was not used, for the event log

  if (!candidate) {
    provider = await pickProvider(s.mode);
    try {
      const w = await ask(s, idea, provider, "cad:generate", TASK_WRITE, FIRST_ATTEMPT, () => programToOutput(demoProgram(idea)), count);
      version = w.version;
      model = w.model;
      source = w.demo ? "demo" : "model";
      candidate = w.demo ? demoProgram(idea) : w.program; // the scripted program keeps its hand-set slider steps
      if (w.demo) provider = null;
    } catch (e) {
      if (!(e instanceof TankLLMError)) throw e;
      trouble = e.message;
    }
  }

  let model3d: Model3D;
  const now = () => new Date().toISOString();
  try {
    let best: { program: ShapeProgram; values?: Record<string, number>; build: CadBuild; source: Model3D["source"] } | null = null;
    if (candidate) {
      const first = await tryBuild(candidate, values);
      if ("build" in first) best = { program: candidate, values, build: first.build, source };
      const problems = "build" in first ? (first.build.report.printable ? [] : first.build.report.warnings) : first.errors;
      if (problems.length) trouble = problems[0];
      if (problems.length && source !== "demo" && s.mode !== "demo") {
        // ONE repair call with the engine's own words.
        try {
          provider ??= await pickProvider(s.mode);
          const previous = `YOUR EARLIER PROGRAM\n${JSON.stringify(programToOutput(candidate))}\n\nWHAT THE 3D ENGINE SAID\n${problems.map((p) => `- ${p}`).join("\n")}`;
          const r = await ask(s, idea, provider, "cad:repair", TASK_REPAIR, previous, () => programToOutput(candidate!), count);
          version = r.version;
          if (!r.demo) {
            model = r.model;
            const second = await tryBuild(r.program);
            if ("build" in second && (!best || score(second.build.report) >= score(best.build.report))) best = { program: r.program, build: second.build, source: "repaired" };
          }
        } catch (e) {
          if (!(e instanceof TankLLMError)) throw e;
          trouble = `${trouble} The repair call failed: ${e.message}`;
        }
      }
    }
    if (!best) {
      const stand = fallbackProgram(idea);
      const built = await tryBuild(stand);
      if (!("build" in built)) throw new Error(`The stand-in solid could not be built: ${built.errors[0]}`);
      best = { program: stand, build: built.build, source: "fallback" };
    }
    model3d = {
      program: best.program,
      values: clampValues(best.program, best.values),
      source: best.source,
      provider: best.source === "fallback" || best.source === "demo" ? null : provider,
      model: best.source === "fallback" ? "" : model,
      hash: best.build.hash,
      report: best.build.report,
      attempts: count.n,
      error: null,
      updated_at: now(),
    };
  } catch (e) {
    if (!(e instanceof BackendOfflineError)) throw e;
    // Keep the program: a later generate only has to build it.
    const program = candidate ?? fallbackProgram(idea);
    model3d = { program, values: clampValues(program, values), source: candidate ? source : "fallback", provider: candidate ? provider : null, model: candidate ? model : "", hash: null, report: null, attempts: count.n, error: /not running/i.test(e.message) ? ENGINE_OFF : e.message, updated_at: now() };
  }

  return mutateTank(id, (t) => {
    const i = t.ideas.find((x) => x.id === ideaId);
    if (!i) return;
    if (!force && i.model3d?.report && !model3d.report) return; // built by someone else meanwhile
    i.model3d = model3d;
    if (version) t.prompt_versions_used[PROMPT] = version;
    logTankEvent(t, "cad_generated", { idea_id: i.id, idea: i.name, source: model3d.source, printable: model3d.report?.printable ?? null, attempts: model3d.attempts, ...(trouble ? { trouble } : {}), ...(model3d.error ? { error: model3d.error } : {}) });
  });
}

/** Record what a refine did (or why it did nothing) so the screen can say it. */
const refineEvent = (t: TankSession, idea: Idea, changed: boolean, message: string) => logTankEvent(t, "cad_refined", { idea_id: idea.id, idea: idea.name, changed, message });

export async function refineCad(id: string, ideaId: string, rawNote: unknown): Promise<TankSession> {
  const s = await getTank(id);
  const idea = need(s, ideaId);
  const m = idea.model3d;
  if (!m) throw new UserError("Build a 3D model for this idea first.");
  if (!(await backendHealth())) throw new UserError(ENGINE_OFF);
  const note = typeof rawNote === "string" ? rawNote.trim().slice(0, 400) : "";
  const values = clampValues(m.program, m.values);
  const current: ShapeProgram = { ...m.program, params: m.program.params.map((p) => ({ ...p, value: values[p.key] })) };
  const scripted = improveValues(m.program, values, m.report?.warnings ?? [], note);

  const count = { n: 0 };
  const provider = await pickProvider(s.mode);
  const previous = `THE CURRENT PROGRAM\n${JSON.stringify(programToOutput(current))}\n\nWHAT THE 3D ENGINE MEASURED\n${m.report ? reportText(m.report) : "- It has not been built yet."}`;
  const task = note ? `${TASK_REFINE}\nThe user asks: "${note}"` : TASK_REFINE;
  const w = await ask(s, idea, provider, "cad:refine", task, previous, () => programToOutput(current), count);

  let next: { program: ShapeProgram; values: Record<string, number>; source: Model3D["source"] } | null = null;
  let message: string;
  if (w.demo) {
    // Scripted runs do not ask a model: apply the small, predictable fixes instead.
    if (scripted.changes.length) {
      next = { program: scripted.program, values: scripted.values, source: m.source };
      message = `Scripted change applied: ${scripted.changes.join("; ")}. A live run asks a model to rewrite the program instead.`;
    } else if (m.report?.warnings.length) message = "This is a scripted sample run, so no model was asked. The scripted fixes cover thin walls, a narrow base and plain size words in your note (taller, wider, thicker…); this warning needs a live model.";
    else message = "This is a scripted sample run, so no model was asked. The model already passes every check; say taller, wider or thicker in the note to resize it.";
  } else {
    next = { program: w.program, values: defaultValues(w.program), source: "repaired" };
    message = "The model was rewritten using the printability report.";
  }

  let build: CadBuild | null = null;
  if (next) {
    let built: Built;
    try {
      built = await tryBuild(next.program, next.values);
    } catch (e) {
      if (e instanceof BackendOfflineError) throw new UserError(/not running/i.test(e.message) ? ENGINE_OFF : e.message);
      throw e;
    }
    if (!("build" in built)) message = `The new program could not be built (${built.errors[0]}), so the earlier model was kept.`;
    else if (m.report?.printable && !built.build.report.printable) message = `The new program was not printable (${built.build.report.warnings[0] ?? "it failed a check"}), so the earlier model was kept.`;
    else build = built.build;
  }

  return mutateTank(id, (t) => {
    const i = t.ideas.find((x) => x.id === ideaId);
    if (!i?.model3d) return;
    if (build && next) {
      i.model3d = { ...i.model3d, program: next.program, values: next.values, source: next.source, provider: w.demo ? i.model3d.provider : provider, model: w.demo ? i.model3d.model : w.model, hash: build.hash, report: build.report, attempts: i.model3d.attempts + (w.demo ? 0 : count.n), error: null, updated_at: new Date().toISOString() };
      t.prompt_versions_used[PROMPT] = w.version;
    }
    refineEvent(t, i, !!build, message);
  });
}

// ---------- the design criteria review (usability, practicality, aesthetics) ----------

const reviews = ((g as typeof g & { __tankDesignReviews?: Map<string, Promise<TankSession>> }).__tankDesignReviews ??= new Map());

/** Score the saved model on the design dimensions. One review at a time per idea; a current review is reused unless `force`. */
export function reviewDesign(id: string, ideaId: string, force = false): Promise<TankSession> {
  const key = `${id}:${ideaId}`;
  const running = reviews.get(key);
  if (running) return running;
  const run = doReview(id, ideaId, force).finally(() => reviews.delete(key));
  reviews.set(key, run);
  return run;
}

async function doReview(id: string, ideaId: string, force: boolean): Promise<TankSession> {
  const s = await getTank(id);
  const idea = need(s, ideaId);
  const m = idea.model3d;
  if (!m?.report || !m.hash) throw new UserError("Build the 3D model first: the scores are worked out from the built model.");
  if (!force && reviewIsCurrent(m)) return s;
  const values = clampValues(m.program, m.values);
  const report = m.report;
  const provider = await pickProvider(s.mode);
  const res = await callModel({
    sessionId: s.id,
    mode: s.mode,
    provider,
    stage: "cad:review",
    promptId: REVIEW_PROMPT,
    effort: QUICK, // the person clicked the model and is waiting for its scores
    vars: { idea: ideaPromptText(idea), model: designFacts(m.program, values, report) },
    schema: DesignReviewOutput,
    temperature: 0.3, // judging, like the Sharks
    demo: () => estimateReview(idea, m.program, report),
    meta: { idea_id: idea.id, idea: idea.name, hash: m.hash },
  });
  const review = toReview(res.data, { hash: m.hash, values }, { provider: res.demo ? null : provider, model: res.model, demo: res.demo, prompt_version: res.prompt_version });
  return mutateTank(id, (t) => {
    const i = t.ideas.find((x) => x.id === ideaId);
    if (!i?.model3d) return;
    i.model3d.review = review; // if the model changed meanwhile, the hash marks this review as out of date
    t.prompt_versions_used[REVIEW_PROMPT] = res.prompt_version;
    logTankEvent(t, "design_reviewed", { idea_id: i.id, idea: i.name, demo: res.demo, ...Object.fromEntries(HEADLINE_KEYS.map((k) => [k, review.scores[k].score])) });
  });
}

export async function setCadValues(id: string, ideaId: string, raw: unknown): Promise<TankSession> {
  const s = await getTank(id);
  const idea = need(s, ideaId);
  const m = idea.model3d;
  if (!m) throw new UserError("Build a 3D model for this idea first.");
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new UserError("Send the slider values as an object of numbers, one per slider.");
  const values = clampValues(m.program, { ...m.values, ...(raw as Record<string, unknown>) });
  let build: CadBuild;
  try {
    build = await buildCad(m.program, values);
  } catch (e) {
    if (e instanceof CadProgramError) throw new UserError(`These dimensions cannot be built: ${e.errors[0]}`);
    if (e instanceof BackendOfflineError) throw new UserError(/not running/i.test(e.message) ? ENGINE_OFF : e.message);
    throw e;
  }
  const before = JSON.stringify(m.program);
  return mutateTank(id, (t) => {
    const i = t.ideas.find((x) => x.id === ideaId);
    if (!i?.model3d || JSON.stringify(i.model3d.program) !== before) throw new UserError("The model changed while you were saving. Try again.");
    Object.assign(i.model3d, { values, hash: build.hash, report: build.report, error: null, updated_at: new Date().toISOString() });
    logTankEvent(t, "cad_values_saved", { idea_id: i.id, idea: i.name, values, printable: build.report.printable });
  });
}
