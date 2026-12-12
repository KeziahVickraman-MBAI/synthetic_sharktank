// Ideas page, "Ask an AI yourself": the pure part. The owner types a plain question, one model
// (Claude, GPT, GLM or Kimi) answers with a few product ideas, and each answer is placed on the same
// two axes as the board's ideas:
//   across  the novelty index against THIS session's "what any AI suggests" ideas (novelty.ts)
//   up      the shelf index against the hand-checked products (shelf.ts)
// The model calls and the embedding are in askServer.ts. The answers never join the idea board.
import { z } from "zod";
import {
  centroid,
  cosineDistance,
  noveltyIndex,
  textHash,
  type Vec,
} from "./novelty";
import {
  baselineIdeas,
  ideaText,
  type AskRun,
  type Brief,
  type ShelfFields,
  type TankSession,
} from "./types";

export const MAX_QUESTION = 1000;
/** Runs kept per session; older ones drop off the chart. */
export const MAX_ASK_RUNS = 6;

const TEXT = z.string().min(1).max(600);
export const AskOutput = z.object({
  ideas: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        pitch: TEXT,
        description: TEXT,
        form: z.string().min(1).max(200),
      }),
    )
    .min(1)
    .max(6),
});
export type AskAnswer = z.infer<typeof AskOutput>["ideas"][number];

/** An answer as the novelty engine sees it: the same text shape as every idea on the board. */
export const askText = (a: AskAnswer) =>
  ideaText({
    name: a.name,
    pitch: a.pitch,
    description: a.description,
    form: a.form,
  } as Parameters<typeof ideaText>[0]);

/**
 * The plain chat answer to the brief (session.plain_chat), as answers, when it was asked about the
 * brief as it is now. These join the baseline ideas in the yardstick: they ARE what any AI suggests.
 */
export const plainBaseline = (s: TankSession): AskAnswer[] =>
  s.plain_chat && s.plain_chat.question === defaultQuestion(s.brief)
    ? s.plain_chat.ideas.map((x) => ({ name: x.name, pitch: x.pitch, description: x.description || x.pitch, form: x.form }))
    : [];

/** Every answer the AI chat gave in this session: the plain chat answer and each run of the owner's asks, one per name. */
export function chatAnswers(s: TankSession): { key: string; answer: AskAnswer }[] {
  const out: { key: string; answer: AskAnswer }[] = [];
  const add = (key: string, answer: AskAnswer) => {
    if (!out.some((x) => x.answer.name.trim().toLowerCase() === answer.name.trim().toLowerCase())) out.push({ key, answer });
  };
  plainBaseline(s).forEach((a, k) => add(`plain:${k}`, a));
  for (const r of s.ask ?? []) r.ideas.forEach((a, k) => add(`ask:${r.id}:${k}`, a));
  return out;
}

/** Which chat answers a novelty measurement used. When it changes, the board is measured again. */
export const chatKey = (s: TankSession) => chatAnswers(s).map((x) => textHash(askText(x.answer))).join(",");

/** Which "what any AI suggests" ideas (and plain chat answers) the across axis was measured against. A run only plots while this still matches. */
export const baselineKey = (s: TankSession) =>
  [...baselineIdeas(s).map((i) => textHash(ideaText(i))), ...plainBaseline(s).map((a) => textHash(askText(a)))]
    .sort()
    .join(",");

/** Across: the novelty index of one vector, against the centre and typical spread of the baseline vectors (as computeNovelty does). */
export function noveltyAgainst(
  v: Vec,
  baseline: readonly Vec[],
): number | null {
  const centre = centroid(baseline);
  if (!centre) return null;
  const radius =
    baseline.reduce((t, b) => t + cosineDistance(b, centre), 0) /
    baseline.length;
  return noveltyIndex(cosineDistance(v, centre), radius);
}

/** The first clause of a brief answer, as a person would say it mid-sentence. */
const firstClause = (t: string, n: number) => {
  let one = t.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s|[:;]\s/)[0].replace(/[.!?]+$/, "");
  if (one.length > n) one = one.slice(0, n).replace(/\s+\S*$/, "");
  return /^[A-Z][a-z]/.test(one) ? one[0].toLowerCase() + one.slice(1) : one;
};

/** The question a person would type into a chat window, written from the brief. Editable in the box. */
export function defaultQuestion(brief: Brief | null): string {
  if (!brief) return "Suggest some AI gadget ideas I could sell in Singapore.";
  const problem = firstClause(brief.problem, 200);
  return `I want to sell an AI gadget to ${firstClause(brief.target_user, 140)}. Their problem: ${problem ? problem[0].toUpperCase() + problem.slice(1) : "not stated"}. What product should I make?`;
}

/** The runs that still plot: measured, and against the baseline ideas the board has now. */
export const plottedRuns = (s: TankSession): AskRun[] =>
  (s.ask ?? []).filter((r) => r.engine && r.baseline_key === baselineKey(s));

// ---------- sample runs ----------

/** Sample answers (no model is called in a sample run): the obvious answers a plain question gets. */
export const SAMPLE_ANSWERS: (AskAnswer & { fields: ShelfFields })[] = [
  {
    name: "Family Voice Recorder",
    pitch:
      "A small AI recorder that captures family conversations and summarises them for busy parents.",
    description:
      "Press a button to record a talk with the doctor or teacher. The AI transcribes it and sends a short summary and to-do list to a phone app.",
    form: "pocket-sized clip-on recorder",
    fields: {
      where_it_lives: "clipped to clothing or carried in a pocket",
      form: "small rectangular recorder with one record button",
      input: "press a button; a microphone records the conversation",
      output: "transcript and summary in a phone app",
      ai_job: "transcribes conversations and summarises the key points",
      revenue: "one-off S$149 plus a monthly subscription",
    },
  },
  {
    name: "Smart Family Hub Display",
    pitch:
      "A kitchen display that keeps the whole family's calendar, reminders and lists in one place.",
    description:
      "A wall-mounted touchscreen syncs everyone's calendars. Parents add events by voice and the AI sends reminders before each one.",
    form: "10-inch wall-mounted touchscreen",
    fields: {
      where_it_lives: "mounted on the kitchen wall",
      form: "ten-inch touchscreen showing a shared family calendar",
      input: "touch the screen or speak a voice command",
      output: "calendar, reminders and lists on the screen",
      ai_job: "organises family schedules and sends reminders",
      revenue: "one-off S$249 plus an optional subscription",
    },
  },
  {
    name: "AI Reminder Speaker",
    pitch:
      "A smart speaker that remembers what the family tells it and reminds them at the right time.",
    description:
      "Say a reminder out loud and the speaker stores it. It answers questions and reads out the day's tasks each morning.",
    form: "round tabletop speaker",
    fields: {
      where_it_lives: "sits on a kitchen or living room table",
      form: "round smart speaker with a light ring",
      input: "speak a request; microphones listen for a wake word",
      output: "spoken answers and reminders through the speaker",
      ai_job: "answers questions and sets spoken reminders",
      revenue: "one-off S$129",
    },
  },
  {
    name: "AI Note Pendant",
    pitch:
      "A wearable pendant that records what parents hear during the day and turns it into to-do lists.",
    description:
      "Tap the pendant to start recording. The AI transcribes the speech and turns promises and dates into a to-do list in the app.",
    form: "small round pendant on a necklace",
    fields: {
      where_it_lives: "worn on a necklace around the neck",
      form: "small round pendant with a hidden microphone",
      input: "tap the pendant; a microphone records nearby speech",
      output: "summaries and to-do lists in a phone app",
      ai_job: "records, transcribes and turns speech into to-do lists",
      revenue: "one-off S$199 plus S$15 a month",
    },
  },
];
export const sampleFields = (name: string) =>
  SAMPLE_ANSWERS.find((a) => a.name === name)?.fields ?? null;

/**
 * The sample answers as measured against the scripted example's "what any AI suggests" ideas, for
 * a sample run with the embedding engine off. Regenerate by asking once in the example session with
 * the engine on and copying the run's numbers here.
 */
export const SAMPLE_MEASURED_ON = "2026-12-12";
export const SAMPLE_BASELINE_KEY = "024650111d62d7c9,155df9a4a9b68380,95a4a740a68ee958,e1bb1fd8387c7575";
export const SAMPLE_POINTS: Record<string, { x: number; y: number; nearest: string; engine: string }> = {
  "Family Voice Recorder": { x: 25, y: 28, nearest: "plaud-notepin", engine: "bge-small-en-v1.5" },
  "Smart Family Hub Display": { x: 58, y: 37, nearest: "echo-show-15", engine: "bge-small-en-v1.5" },
  "AI Reminder Speaker": { x: 38, y: 52, nearest: "limitless-pendant", engine: "bge-small-en-v1.5" },
  "AI Note Pendant": { x: 44, y: 28, nearest: "limitless-pendant", engine: "bge-small-en-v1.5" },
};
