// Ideas page, "Ask an AI yourself", on the server (maths in ask.ts).
// 1. Ask: the owner's plain question goes to the chosen model (prompts/tank_ask), nothing else added.
// 2. Describe: each answer is rewritten into the six shelf fields (prompts/tank_normalise), by the
//    same model that describes the board's ideas, so both are described alike.
// 3. Place: answers and the "what any AI suggests" ideas are embedded with the semantic model.
//    Across = novelty index against those ideas; up = shelf index against the real products.
//    Without the semantic model there is no comparable number: a live run says so, a sample run
//    copies the dated measurement (ask.ts SAMPLE_POINTS) when the yardstick is the same.
// Every call is in the run log; the answers are kept in session.ask, never on the idea board.
import "server-only";
import { SHELF, SHELF_INDUSTRIES } from "../../../config/tank/shelf";
import {
  AskOutput,
  MAX_ASK_RUNS,
  MAX_QUESTION,
  SAMPLE_ANSWERS,
  SAMPLE_MEASURED_ON,
  SAMPLE_POINTS,
  SAMPLE_BASELINE_KEY,
  askText,
  baselineKey,
  noveltyAgainst,
  plainBaseline,
  sampleFields,
  type AskAnswer,
} from "./ask";
import { backendHealth } from "./backend";
import { UserError } from "./errors";
import { callModel, pickProvider, TankLLMError } from "./llm";
import { computeShelf, fieldText, shelfTexts } from "./shelf";
import { COVERED, NormaliseOutput, vectorsFor } from "./shelfServer";
import { QUICK } from "./speed";
import { newId } from "../store";
import { getTank, logTankEvent, mutateTank } from "./store";
import {
  askModelLabel,
  baselineIdeas,
  ideaText,
  isAskModel,
  SHELF_FIELDS,
  type AskIdea,
  type AskModelId,
  type AskRun,
  type ShelfFields,
  type TankSession,
} from "./types";

const pickFields = (x: Record<string, string>): ShelfFields =>
  Object.fromEntries(SHELF_FIELDS.map((f) => [f, x[f].trim()])) as ShelfFields;

/** The six shelf fields per answer, by index. Missing = could not be described. */
async function describe(
  s: TankSession,
  model: AskModelId,
  answers: AskAnswer[],
): Promise<Map<number, ShelfFields>> {
  const out = new Map<number, ShelfFields>();
  let provider: AskModelId;
  try {
    provider = await pickProvider(s.mode); // the board's describer, so both sets are described alike
  } catch {
    provider = model; // only this model is connected (e.g. GPT alone)
  }
  try {
    const res = await callModel({
      sessionId: s.id,
      mode: s.mode,
      provider,
      stage: "ask:shelf",
      promptId: "tank_normalise",
      vars: {
        ideas: answers
          .map(
            (a, k) =>
              `ID: a${k}\n${a.name}. ${a.pitch} ${a.description} Form: ${a.form}`,
          )
          .join("\n\n"),
      },
      schema: NormaliseOutput,
      demo: () => ({
        ideas: answers.flatMap((a, k) =>
          sampleFields(a.name)
            ? [{ id: `a${k}`, ...sampleFields(a.name)! }]
            : [],
        ),
      }),
      meta: { ask_model: model, ideas: answers.length },
      effort: QUICK,
    });
    for (const x of res.data.ideas) {
      const k = Number(x.id.replace(/^a/, ""));
      if (Number.isInteger(k) && k >= 0 && k < answers.length)
        out.set(k, pickFields(x));
    }
  } catch (e) {
    if (!(e instanceof TankLLMError)) throw e;
  }
  return out;
}

/** Positions for every answer, or a note saying why there are none. */
async function place(
  s: TankSession,
  model: AskModelId,
  answers: AskAnswer[],
): Promise<{
  ideas: AskIdea[];
  engine: string | null;
  note: string | null;
  measured_on?: string;
}> {
  const bare = (note: string) => ({
    ideas: answers.map((a) => ({ ...a, x: null, y: null, nearest: null })),
    engine: null,
    note,
  });
  const baseline = baselineIdeas(s);
  if (!baseline.length || !s.novelty)
    return bare(
      "The board has no “what any AI suggests” ideas measured yet, so there is nothing to measure against.",
    );

  const health = await backendHealth();
  if (!health?.embed_engine || s.novelty.engine !== health.embed_engine) {
    // A sample run: copy the dated measurement, if it was made against these same baseline ideas.
    if (
      s.mode === "demo" &&
      baselineKey(s) === SAMPLE_BASELINE_KEY &&
      answers.every((a) => SAMPLE_POINTS[a.name])
    )
      return {
        ideas: answers.map((a) => ({ ...a, ...SAMPLE_POINTS[a.name] })),
        engine: SAMPLE_POINTS[answers[0].name].engine,
        note: null,
        measured_on: SAMPLE_MEASURED_ON,
      };
    return bare(
      !health?.embed_engine
        ? "The measuring engine is not running, so these answers cannot be placed on the chart."
        : "The board was measured with a different engine, so these answers would not be comparable. Re-measure the board first.",
    );
  }

  const fields = await describe(s, model, answers);
  // The plain chat answers to the brief are part of the yardstick too (ask.ts plainBaseline).
  const plain = plainBaseline(s);
  const ideaTexts = [
    ...baseline.map((i) => fieldText(ideaText(i))),
    ...plain.map((a) => fieldText(askText(a))),
    ...answers.map((a) => fieldText(askText(a))),
  ];
  const described = [...fields.values()].map((f) => ({ fields: f }));
  const v = await vectorsFor([...ideaTexts, ...shelfTexts(SHELF, described)]);
  if (!v)
    return bare(
      "The measuring engine stopped while placing the answers. Try again.",
    );
  const unitVec = (x: number[]) => {
    const len = Math.sqrt(x.reduce((t, y) => t + y * y, 0));
    return len > 1e-12 ? x.map((y) => y / len) : x;
  };
  const base = [...baseline.map((i) => v.vec(ideaText(i))), ...plain.map((a) => v.vec(askText(a)))].map(unitVec);
  const shelf = computeShelf(
    answers.map((_, k) => ({
      id: `a${k}`,
      industry: SHELF_INDUSTRIES[0],
      fields: fields.get(k) ?? null,
    })), // every product is ranked; the industry only says "on the shelf"
    SHELF,
    COVERED,
    v.vec,
    v.engine,
  );
  return {
    engine: v.engine,
    note:
      fields.size < answers.length
        ? "Some answers could not be described in the six shelf fields, so they have no height on the chart."
        : null,
    ideas: answers.map((a, k) => {
      const p = shelf.points[`a${k}`];
      return {
        ...a,
        x: noveltyAgainst(unitVec(v.vec(askText(a))), base),
        y: p?.index ?? null,
        nearest: p?.nearest ?? null,
      };
    }),
  };
}

/** POST /api/tank/ask: ask one model a plain question, place its answers, keep the run. */
export async function runAsk(
  id: string,
  model: unknown,
  question: unknown,
): Promise<TankSession> {
  if (!isAskModel(model))
    throw new UserError("Choose Claude, GPT, GLM or Kimi.");
  const q = typeof question === "string" ? question.trim() : "";
  if (q.length < 5) throw new UserError("Write a question first.");
  if (q.length > MAX_QUESTION)
    throw new UserError(`Keep the question under ${MAX_QUESTION} characters.`);
  const s = await getTank(id);

  const res = await callModel({
    sessionId: s.id,
    mode: s.mode,
    provider: model,
    stage: "ask:plain",
    promptId: "tank_ask",
    vars: { question: q },
    schema: AskOutput,
    demo: () => ({
      ideas: SAMPLE_ANSWERS.map(({ name, pitch, description, form }) => ({
        name,
        pitch,
        description,
        form,
      })),
    }),
    meta: { ask_model: model },
  });
  const placed = await place(s, model, res.data.ideas);
  const run: AskRun = {
    id: newId("ask"),
    at: new Date().toISOString(),
    model,
    served_model: res.model,
    question: q,
    demo: res.demo,
    baseline_key: baselineKey(s),
    engine: placed.engine,
    ...(placed.measured_on ? { measured_on: placed.measured_on } : {}),
    note: placed.note,
    ideas: placed.ideas,
  };
  return mutateTank(id, (now) => {
    now.ask = [...(now.ask ?? []), run].slice(-MAX_ASK_RUNS);
    logTankEvent(now, "ask_plotted", {
      model: askModelLabel(model),
      served_model: run.served_model,
      demo: run.demo,
      ideas: run.ideas.length,
      placed: run.ideas.filter((i) => i.x != null && i.y != null).length,
      engine: run.engine,
    });
  });
}
