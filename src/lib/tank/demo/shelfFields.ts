// Sample mode: the six shelf-comparison fields for every scripted idea in the example run
// (src/lib/tank/demo/example.ts), keyed by idea name. In a live run a model writes these with
// prompts/tank_normalise.v1.0.md; here they are written by hand, by the same rules, from each
// idea's own name, pitch and description only. They were written BEFORE the shelf products were
// researched, so they could not be tuned to land near or far from any real product.
// Pure data: safe in the browser and on the server.
import type { ShelfFields } from "../types";

const f = (where_it_lives: string, form: string, input: string, output: string, ai_job: string, revenue: string): ShelfFields => ({ where_it_lives, form, input, output, ai_job, revenue });

/** The obvious answers ("What any AI suggests"). The other lanes' near-copies share their original's fields. */
export const BASELINE_FIELDS: Record<string, ShelfFields> = {
  "AI Voice Note Recorder": f(
    "clipped to a shirt or stuck to the back of a phone",
    "slim card-sized recorder with a magnetic back",
    "press a button; microphones record conversations, calls and meetings",
    "transcript, summary and to-do list in a phone app",
    "transcribes recordings and summarises them into notes and to-dos",
    "one-off device price with an app",
  ),
  "AI Family Calendar Display": f(
    "hung on the kitchen wall",
    "10-inch touchscreen in a flat frame",
    "family members speak events; it also reads school emails",
    "shared family calendar on screen and reminders to each phone",
    "adds spoken and emailed events to a calendar sorted by person",
    "one-off device price with an app",
  ),
  "AI Home Assistant Speaker": f(
    "on the kitchen counter",
    "compact cylinder smart speaker with a fabric grille",
    "spoken questions and dictated notes through a microphone",
    "spoken answers, timers and a notes list in a phone app",
    "answers questions, sets reminders and keeps dictated family notes",
    "one-off device price; cloud service",
  ),
  "AI Storytelling Speaker": f(
    "on a child's shelf",
    "rounded soft-touch speaker with a large top button",
    "the child asks for a story by voice",
    "a story read aloud; parents set limits in a phone app",
    "makes up bedtime stories and answers a child's questions",
    "one-off device price with an app",
  ),
  "AI Translator Device": f(
    "carried in the hand",
    "slim handheld bar with a small screen and two buttons",
    "each person presses their button and speaks",
    "translation spoken aloud and shown as text on the screen",
    "translates a conversation between two languages in real time",
    "one-off device price; needs a data connection",
  ),
};

/** The ideas pushed away from the average (the example's twelve platform ideas). */
export const PLATFORM_FIELDS: Record<string, ShelfFields> = {
  "Doc Slip": f(
    "on the back of a phone or clipped to a shirt at the clinic",
    "card-thin slip with a magnetic back and a clip",
    "press a button; two microphones record a doctor's consultation",
    "medicine instructions saved as a card in a phone app",
    "keeps only the medicine instructions and deletes the audio",
    "one-off S$129 plus S$9 a month for summaries",
  ),
  Holdfast: f(
    "on a key ring, carried everywhere",
    "small rounded key-ring tag with a squeeze plate",
    "squeeze the tag and say a promise aloud",
    "vibration that grows firmer as the deadline nears",
    "works out the promise and its deadline from speech",
    "one-off S$69",
  ),
  Lockgate: f(
    "on the front door frame",
    "slim vertical strip with a speaker and a press bar",
    "press the strip and speak a message for one person",
    "the message spoken aloud when that person walks in",
    "files spoken messages by person and recognises who walks in",
    "one-off S$89",
  ),
  Switchyard: f(
    "in the middle of the dining table",
    "round puck with a turning top and a light ring",
    "spin the top on; a microphone ring hears dinner conversation",
    "plans added to each person's calendar; week read aloud",
    "recognises speakers and routes spoken plans to the right calendar",
    "one-off S$149",
  ),
  Beadline: f(
    "stuck to the fridge door",
    "long light bar with a column of beads per person",
    "say a job and a name aloud near the fridge",
    "a bead lights in that person's column; tap to hear the job",
    "recognises who a spoken chore is for and tracks it until done",
    "one-off S$99",
  ),
  Bagcast: f(
    "hanging on a child's school bag",
    "small tag with an e-ink screen and a strap loop",
    "parents forward school messages and speak notes; NFC stickers on items",
    "tomorrow's list on the e-ink screen, ticked as items go in",
    "picks out what the child must bring tomorrow from messages",
    "one-off S$79",
  ),
  Quillo: f(
    "in a child's hand and at the bedside",
    "pebble-sized toy with a crank",
    "the child asks a why-question aloud",
    "at bedtime, one answer told aloud as a short story",
    "turns a child's question into an age-right story",
    "one-off S$79 plus paid story packs",
  ),
  Inklight: f(
    "on a child's desk",
    "desk lamp with a camera in the head",
    "the child slides a drawing under the lamp's camera",
    "a story spoken aloud from the drawn characters",
    "reads a child's drawing and tells a story about it",
    "one-off S$169",
  ),
  Bobmark: f(
    "clipped to the page of a paper book",
    "bookmark clip with a small flag",
    "the child reads aloud into a microphone",
    "hard words said quietly, a flag raised, a nightly line to parents",
    "follows a child reading aloud and helps with hard words",
    "one-off S$59",
  ),
  Talkspan: f(
    "on the dining table between grandparent and grandchild",
    "two-faced bridge-shaped table speaker",
    "two people talk, each facing one side's microphones",
    "translation spoken aloud from the other face at talking pace",
    "translates between Chinese dialects and English in conversation",
    "one-off S$179 plus S$6 a month for dialect packs",
  ),
  Stepline: f(
    "stuck to the fridge in the kitchen",
    "magnetic panel with an e-ink strip and a press plate",
    "the parent presses and speaks instructions in English",
    "steps shown one at a time in the helper's language; replies played back",
    "translates a parent's instructions into step-by-step text for a helper",
    "one-off S$129",
  ),
  Scenedial: f(
    "on a child's desk",
    "round dial with eight printed scenes",
    "turn the dial to a scene and talk in Mandarin",
    "a spoken conversation with an AI character",
    "plays a character to practise spoken Mandarin at the child's level",
    "one-off S$99 plus paid scene packs",
  ),
};

/** The other lanes' near-copies of the obvious answers (EXAMPLE_BASELINE): same product, other words, so the same fields. */
const BASELINE_COPIES: Record<string, string> = {
  "NoteMate AI Voice Recorder": "AI Voice Note Recorder",
  "AI Voice Recorder": "AI Voice Note Recorder",
  "FamilyHub AI Calendar Display": "AI Family Calendar Display",
  "HomeMind AI Assistant Speaker": "AI Home Assistant Speaker",
  "AI Assistant Speaker": "AI Home Assistant Speaker",
};

/** Sample mode: the hand-written fields for a scripted idea, by name. Null for anything else (a reworked idea, say). */
export function sampleShelfFields(name: string): ShelfFields | null {
  return BASELINE_FIELDS[BASELINE_COPIES[name] ?? name] ?? PLATFORM_FIELDS[name] ?? null;
}
