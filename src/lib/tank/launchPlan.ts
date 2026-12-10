// Stage 6 (Plan): the launch plan for the winning idea, as data. Eight weeks in four phases, each
// task with who does it, what it delivers, a rough cost and, at the end of each phase, a pass/fail
// gate with a number. Built from the session: the idea's own parts and text, the brief's price and
// budget, the 3D model's print report and the Sharks' doubts. plan.ts draws it with Archify.
// Every money figure is a rough planning number to be replaced by quotes, and is labelled so.
// Pure: safe on the server, in the browser and in tests.
import { tankShark } from "../../../config/tank/sharks";
import { partsCost, readIdea, shelfPrice, type IdeaReading } from "./ideaReading";
import { readPanel } from "./panel";
import type { Idea, LensId, TankSession } from "./types";

export type PlanLane = "owner" | "maker" | "ai" | "customers";
export const PLAN_LANES: { id: PlanLane; label: string }[] = [
  { id: "owner", label: "Store owner" },
  { id: "maker", label: "Maker" },
  { id: "ai", label: "AI and firmware" },
  { id: "customers", label: "Customers" },
];

export interface PlanTask {
  id: string;
  phase: number; // 0..3
  week: number; // 1..8
  day: number; // 0 = Monday .. 4 = Friday
  lane: PlanLane;
  title: string; // a full sentence-like title for the week-by-week view
  label: string; // at most 13 characters, for a workflow box
  sublabel: string;
  detail: string; // what to do, the deliverable and the cost
  gate?: string; // the pass/fail test that ends the phase
}
export interface PlanPhase {
  id: string;
  label: string; // "Weeks 1–2: Prototype"
  weeks: [number, number];
  goal: string;
  gate: string;
}
export interface BomLine {
  part: string;
  cost: number;
}
export interface SharkTest {
  shark: string;
  stance: "in" | "out";
  question: string;
  phase: number;
  test: string;
}
export interface LaunchPlan {
  idea: Idea | null;
  name: string;
  currency: string;
  price: { low: number; high: number; target: number } | null;
  batch: { units: number; budget: number | null };
  ai: { capability: string[]; prototype: string; production: string; privacy: string[] };
  bom: { lines: BomLine[]; parts: number; assembly: number; freight: number; landed: number; ceiling: number | null; margin: number | null };
  print: { ready: boolean; size: string; grams: number | null; hours: number | null };
  phases: PlanPhase[];
  tasks: PlanTask[];
  sharkTests: SharkTest[];
  splits: string[];
  compliance: string[];
  launch: { preorders: number; deadlineWeek: number; upfront: number | null };
}

// ---------- helpers ----------

const round = (n: number) => Math.round(n);
const money = (cur: string, n: number) => `${cur ? `${cur} ` : ""}${Math.round(n).toLocaleString("en-US")}`;
const lc = (t: string) => t.toLowerCase();
const has = (re: RegExp, text: string) => re.test(text);
/** First-batch units and spend, from a budget line like "First batch of 300 units for under SGD 25,000". */
export function batchOf(budget: string | null | undefined): { units: number; budget: number | null } {
  const b = budget ?? "";
  const units = Number((b.match(/(\d[\d,]*)\s*units?/i)?.[1] ?? "300").replace(/,/g, "")) || 300;
  const spend = b.match(/(?:under|below|up to|about|budget of)\s*(?:SGD|USD|S\$|US\$|EUR|GBP|\$|£|€)?\s*(\d[\d,]*)(?![\d,]*\s*units)/i)?.[1];
  const amount = spend ? Number(spend.replace(/,/g, "")) : NaN;
  return { units, budget: Number.isFinite(amount) && amount >= 1000 ? amount : null };
}

/** What the AI in this device has to do, read from its own text. */
function capabilities(text: string, r: IdeaReading): string[] {
  const out: string[] = [];
  if (r.mic || has(/speech|voice|listens?|spoken|says? |talk|conversation|dictat/, text)) out.push("speech to text");
  if (has(/translat|dialect|language/, text)) out.push("translation");
  if (has(/summar|keeps only|instruction|notes?\b|transcript|to-?dos?|promise|plans?\b|sorts? (each|it|what)|works out who/, text)) out.push("understanding and summarising what was said");
  if (has(/stor(y|ies)|answers?|tells?|reads? (it )?(back|aloud)|says (it|the) (back|once)|repeats|conversation in/, text)) out.push("a spoken reply (text to speech)");
  if (r.camera || has(/recogni[sz]es? (faces|objects|what it sees)|vision/, text)) out.push("recognising what the camera sees");
  if (!out.length) out.push("the device's own judgement from its sensor readings");
  return out;
}

/** Which phase a Shark's doubt is settled in: 0 bench, 1 homes, 2 cost and compliance, 3 launch. */
function phaseFor(question: string, lowLens?: LensId): number {
  const q = lc(question);
  if (/buy again|margin|cost|price|pay|money|license|licen[cs]e|royalt|repeat|cheapest|over the/.test(q)) return 2;
  if (/prove|claim|technology|work|accura|big company|recogni|contractor|build/.test(q)) return 0;
  if (/who is|person|friend|demonstrat|use|want|home/.test(q)) return 1;
  return lowLens === "viability" ? 2 : lowLens === "feasibility" ? 0 : 1;
}

const PHASE_TEST = [
  (q: string) => `Bench test in weeks 1–2 answers it: ${q}`,
  (q: string) => `Home trial in weeks 3–4 answers it: ${q}`,
  (q: string) => `Quotes and the price test in weeks 5–6 answer it: ${q}`,
  (q: string) => `The pre-order page in weeks 7–8 answers it: ${q}`,
];

// ---------- the plan ----------

export function launchPlan(s: TankSession, idea: Idea | null): LaunchPlan {
  const name = idea?.name ?? "Your idea";
  const r = idea ? readIdea(idea, s) : null;
  const text = lc(`${idea?.pitch ?? ""} ${idea?.description ?? ""} ${(idea?.materials ?? []).join(" ")}`);
  const sp = shelfPrice(s.brief?.budget);
  const currency = sp?.currency || "SGD";
  const target = sp ? round((sp.low + sp.high) / 2 / 10) * 10 - 1 : null; // e.g. 124 -> 119; a shelf price ends in 9
  const price = sp ? { low: sp.low, high: sp.high, target: target && target >= sp.low ? target : sp.high } : null;
  const batch = batchOf(s.brief?.budget);

  // --- the AI, made concrete ---
  const capability = r ? capabilities(text, r) : ["the device's main job"];
  const listens = capability.includes("speech to text");
  const sees = capability.some((c) => c.startsWith("recognising"));
  const prototype = sees
    ? "Raspberry Pi Zero 2 W with a camera module, sending frames to a hosted vision model while the idea is tested"
    : listens
      ? `Raspberry Pi Zero 2 W with an I2S MEMS microphone${capability.some((c) => c.startsWith("a spoken")) ? " and a small speaker" : ""}: Whisper (small) for speech to text on the board, a hosted model (Claude, GLM or Kimi, as in this app's model lanes) for ${capability.includes("translation") ? "translation and " : ""}the summary, while the idea is tested`
      : "an ESP32-S3 board reading the sensor, with the judging done by a hosted model while the idea is tested";
  const production = sees
    ? "a camera SoC with a small neural accelerator running the vision model on the device; only the result leaves the home"
    : listens
      ? "a low-power SoC with a neural accelerator (Rockchip RV1106 class) running speech to text on the device; only text leaves the home, and only when the owner allows. Keep the hosted model for the summary, or a small on-device model if the margin allows"
      : "the ESP32-S3 itself, with the model reduced to run on the chip";
  const privacy = (s.brief?.constraints ?? []).filter((c) => /listening|record|audio|camera|privacy|leaves?\b|cloud|offline|on the device/i.test(c) && !/^the ai is the product/i.test(c));
  if (listens && !privacy.length) privacy.push("A light shows whenever it is listening, and recordings are deleted once they are turned into text");

  // --- bill of materials ---
  // A chip that runs the AI on the device (with a neural accelerator) costs more than a plain controller.
  const lines: BomLine[] = (idea?.materials ?? []).map((m) => ({ part: m, cost: partsCost([m]) + (/\bai chip|neural|npu/i.test(m) ? 6 : 0) }));
  if (listens && !lines.some((l) => /board|chip|controller/i.test(l.part))) lines.push({ part: "AI board (production SoC with neural accelerator)", cost: 9 });
  const parts = lines.reduce((t, l) => t + l.cost, 0);
  const assembly = 4 + 2; // assembly and test, plus box and manual
  const freight = round((parts + assembly) * 0.1);
  const landed = parts + assembly + freight;
  const ceiling = price ? round(price.target / 3) : null; // the usual rule for selling online: landed cost no more than a third of the price
  const margin = price ? round(((price.target - landed) / price.target) * 100) : null;

  // --- 3D print ---
  const rep = idea?.model3d?.report ?? null;
  const dims = idea ? `${idea.dimensions.length_mm} × ${idea.dimensions.width_mm} × ${idea.dimensions.height_mm} mm` : "";
  const grams = rep ? round(rep.est_grams) : null;
  const print = { ready: !!rep?.printable, size: rep ? rep.bbox_mm.map(round).join(" × ") + " mm" : dims, grams, hours: grams ? Math.max(1, round(grams / 12)) : null };

  // --- the Sharks' doubts, as tests ---
  const panel = readPanel(s);
  const evals = (panel?.evaluations ?? []).filter((e) => e.idea_id === idea?.id);
  const lowLens = (sharkId: string): LensId | undefined => {
    const e = evals.find((x) => x.shark_id === sharkId);
    if (!e) return undefined;
    return (Object.entries(e.scores) as [LensId, number][]).sort((a, b) => a[1] - b[1])[0]?.[0];
  };
  // Sharks who ask the same question share one test: "Parks and Bucks (in), Snarks (out)".
  const byQuestion = new Map<string, typeof evals>();
  for (const e of evals) byQuestion.set(e.question.trim(), [...(byQuestion.get(e.question.trim()) ?? []), e]);
  const sharkTests: SharkTest[] = [...byQuestion].map(([question, es]) => {
    const phase = phaseFor(question, lowLens(es[0].shark_id));
    const names = es.map((e) => tankShark(e.shark_id).name);
    const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    return { shark: who, stance: es.every((e) => e.stance === "in") ? "in" : es.every((e) => e.stance === "out") ? "out" : "in", question, phase, test: PHASE_TEST[phase](question) };
  });
  const lensWord: Record<string, string> = { desirability: "whether people want it", viability: "whether the money works", feasibility: "whether it can be built" };
  const splits = (panel?.splits ?? [])
    .filter((x) => x.idea_id === idea?.id)
    .map((x) => `${tankShark(x.low.shark_id).name} gave ${x.low.score} and ${tankShark(x.high.shark_id).name} gave ${x.high.score} on ${lensWord[x.lens] ?? x.lens}: settled in ${x.lens === "desirability" ? "the home trial (weeks 3–4)" : x.lens === "viability" ? "the quotes and price test (weeks 5–6)" : "the bench test (weeks 1–2)"}`);

  // --- compliance and shipping ---
  const sg = /SGD|S\$/.test(s.brief?.budget ?? "") || /singapore|hdb/i.test(`${s.brief?.target_user ?? ""} ${s.brief?.context_of_use ?? ""}`);
  const radio = listens || sees || /wi-?fi|bluetooth|radio|wireless|app|phone|cloud|sends?/.test(text);
  const compliance: string[] = [];
  if (radio) compliance.push(`${sg ? "IMDA equipment registration for the Wi-Fi or Bluetooth radio (Singapore); " : ""}FCC or CE marking before selling to the US or Europe. Use an already-certified radio module so only the finished product needs a short test`);
  if (r?.power === "battery") compliance.push("Lithium battery: get the UN38.3 test summary and safety data sheet from the cell supplier; couriers need them to ship it");
  if (r?.power !== "battery") compliance.push("Power: ship with an already-certified USB-C adapter (Safety Mark in Singapore) rather than certifying your own");
  if (listens || sees) compliance.push(`${sg ? "PDPA" : "Data protection"}: a one-page privacy notice saying what is ${sees ? "seen" : "heard"}, what is kept, where and for how long; a light whenever it is ${sees ? "looking" : "listening"}`);
  if (/thermal printer|paper roll/.test(text)) compliance.push("Paper rolls: BPA-free thermal paper, and a refill pack listed beside the device");
  if (r?.claim) compliance.push(`Claims: say nothing about ${r.claim} that a test has not shown; keep the test results`);
  compliance.push("Listing: product safety and returns wording on the store page; a warranty of at least 12 months");

  // --- launch numbers ---
  const preorders = Math.max(30, round(batch.units / 3));
  const upfront = batch.budget;

  // --- phases and gates ---
  const benchGate = listens
    ? `Gets ${capability.includes("translation") ? "8" : "9"} of 10 recorded test cases right${capability.includes("translation") ? " (checked by a native speaker)" : ""}, in a normal room with the TV on`
    : sees
      ? "Recognises 9 of 10 test scenes correctly in normal room light"
      : "Gives the right answer in 9 of 10 bench runs";
  const phases: PlanPhase[] = [
    { id: "p1", label: "Weeks 1–2: Prototype", weeks: [1, 2], goal: "One working prototype from the printed housing and off-the-shelf parts", gate: benchGate },
    { id: "p2", label: "Weeks 3–4: Prove it in homes", weeks: [3, 4], goal: "Five real homes live with it for two weeks", gate: "4 of 5 homes still use it in week 2, and 3 of 5 say they would pay the price" },
    { id: "p3", label: "Weeks 5–6: Cost, comply, source", weeks: [5, 6], goal: "A landed cost you can trust and the paperwork started", gate: ceiling ? `Landed cost at or under ${money(currency, ceiling)} a unit (a third of the ${money(currency, price!.target)} price), from two supplier quotes` : "Landed cost at or under a third of the retail price, from two supplier quotes" },
    { id: "p4", label: "Weeks 7–8: Pre-order and launch", weeks: [7, 8], goal: "A pre-order page that tells you whether to make the first batch", gate: `${preorders} pre-orders by the end of week 8 (a third of the ${batch.units}-unit batch); if not, change the page or the price before ordering stock` },
  ];

  const doubt = (phase: number) => sharkTests.filter((t) => t.phase === phase).map((t) => `${t.shark}: ${t.question}`);
  const partsNote = lines.length ? lines.map((l) => l.part).join(", ") : "the board, the sensor and the power supply";
  const priceText = price ? money(currency, price.target) : "the retail price";
  const raw: PlanTask[] = [
    { id: "print", phase: 0, week: 1, day: 0, lane: "maker", label: "Print case", sublabel: print.grams ? `STL, about ${print.grams} g` : "STL from stage 4",
      title: `Print the ${name} housing from the Prototype-stage STL`,
      detail: `Download the STL from the Prototype stage and print it in PLA or PETG${print.size ? ` (${print.size}${print.grams ? `, about ${print.grams} g, roughly ${print.hours} h` : ""})` : ""}. ${print.ready ? "The printability check passed." : "Run the printability check in the Prototype stage first."} Print two: one to build into, one to hand around. Cost: about ${money(currency, 15)} in filament, or ${money(currency, 40)} at a print shop.` },
    { id: "ai_bench", phase: 0, week: 1, day: 0, lane: "ai", label: "AI on bench", sublabel: capability[0],
      title: `Get the AI working on the bench, ${capability[0]} first`,
      detail: `What the AI must do: ${capability.join("; ")}. Prototype route: ${prototype}. Record 10 real test cases first (for example, real instructions read aloud by two different voices) so every later change is checked on the same cases. Cost: about ${money(currency, 60)} for the board and microphone, plus a few dollars of model usage.` },
    { id: "parts", phase: 0, week: 1, day: 2, lane: "owner", label: "Order parts", sublabel: `${lines.length || 3} parts, 2 sets`,
      title: "Order two sets of prototype parts",
      detail: `Order two sets of: ${partsNote}. Buy from a local electronics shop or an online marketplace so they arrive within the week. Cost: about ${money(currency, parts * 2 + 40)} for two sets.` },
    { id: "fit", phase: 0, week: 2, day: 0, lane: "maker", label: "Fit parts", sublabel: "board, mic, power",
      title: "Fit the parts into the printed housing",
      detail: `Fit ${partsNote} into the print. Check the light, the button and the charging port line up; note every change the housing needs for the next print.` },
    { id: "bench", phase: 0, week: 2, day: 3, lane: "ai", label: "Bench test", sublabel: "10 test cases", gate: benchGate,
      title: "Gate 1: bench test on the 10 recorded cases",
      detail: `Run the 10 recorded test cases through the finished prototype. Pass: ${benchGate}. ${doubt(0).length ? `It also answers the Sharks: ${doubt(0).join(" ")}` : ""} If it fails, fix the AI before anything else: nothing later matters if this does not work.` },
    { id: "homes", phase: 1, week: 3, day: 0, lane: "customers", label: "Home trial", sublabel: "5 homes, 2 weeks",
      title: "Five homes start a two-week trial",
      detail: `Lend the prototype to five households that match the brief (${s.brief?.target_user?.split(/[.:]/)[0] ?? "the people in the brief"}). Give no instructions beyond the box. Ask them to message you once when it helps and once when it annoys. Cost: a thank-you voucher of about ${money(currency, 30)} each.` },
    { id: "sharks", phase: 1, week: 3, day: 2, lane: "owner", label: "Shark tests", sublabel: `${sharkTests.length || 3} open questions`,
      title: "Run the Sharks' open questions as tests",
      detail: sharkTests.length ? sharkTests.map((t) => `${t.shark}: ${t.test}`).join(" ") : "Write down the three questions a sceptical buyer would ask, and test each one in the homes." },
    { id: "price", phase: 1, week: 4, day: 2, lane: "owner", label: "Price test", sublabel: `ask ${priceText}`,
      title: `Price test: would they pay ${priceText}?`,
      detail: `At the end of week 4, show each home a mock store page at ${priceText}${price ? ` (your range is ${money(currency, price.low)} to ${money(currency, price.high)})` : ""} and ask them to put down a small refundable deposit. A deposit counts; "I would buy it" does not.` },
    { id: "use", phase: 1, week: 4, day: 4, lane: "customers", label: "Still used?", sublabel: "4 of 5 homes", gate: phases[1].gate,
      title: "Gate 2: is it still in use in week 2?",
      detail: `Pass: ${phases[1].gate}. Count use in the second week only: the first week is novelty. ${doubt(1).length ? `This also answers: ${doubt(1).join(" ")}` : ""}` },
    { id: "bom", phase: 2, week: 5, day: 0, lane: "owner", label: "Quotes", sublabel: ceiling ? `≤ ${money(currency, ceiling)} landed` : "two suppliers",
      title: "Get two supplier quotes and work out the landed cost",
      detail: `Ask two suppliers to quote ${batch.units} sets of parts, assembly and the box. Rough count today: parts ${money(currency, parts)}, assembly and box ${money(currency, assembly)}, freight and duty ${money(currency, freight)}, landed ${money(currency, landed)} a unit${ceiling ? ` against a ceiling of ${money(currency, ceiling)}` : ""}. ${doubt(2).length ? `It also answers: ${doubt(2).join(" ")}` : ""}` },
    { id: "tooling", phase: 2, week: 5, day: 1, lane: "maker", label: "Tooling", sublabel: "2–3 moulders",
      title: "Housing quotes: moulded or printed for the first batch",
      detail: `Send the STL (and the OpenSCAD file from the Prototype stage) to two or three moulders for a quote on a soft aluminium tool for ${batch.units} housings, usually a few thousand dollars. Compare with printing or resin-casting the first ${batch.units}: at this volume printing can be cheaper, and the tool can wait for the second batch.` },
    { id: "ondevice", phase: 2, week: 5, day: 2, lane: "ai", label: "On-device AI", sublabel: listens ? "speech on the chip" : "model on the chip",
      title: "Move the AI onto the production board",
      detail: `Production route: ${production}. Re-run the 10 recorded test cases on the production board; it must score the same as the prototype. ${privacy.length ? `Keep the promise in the brief: ${privacy.join("; ")}.` : ""}` },
    { id: "certify", phase: 2, week: 6, day: 0, lane: "owner", label: "Certify", sublabel: sg ? "IMDA, PDPA" : "radio, privacy",
      title: `Start certification and the privacy notice`,
      detail: compliance.join(" ") },
    { id: "cost_gate", phase: 2, week: 6, day: 4, lane: "owner", label: "Cost gate", sublabel: margin !== null ? `margin ${margin}%` : "landed cost", gate: phases[2].gate,
      title: "Gate 3: does the landed cost leave a margin?",
      detail: `Pass: ${phases[2].gate}. At the rough count the margin at ${priceText} is ${margin ?? "unknown"}%. If the quotes come in higher, cut a part before raising the price.` },
    { id: "page", phase: 3, week: 7, day: 0, lane: "owner", label: "Pre-order", sublabel: priceText,
      title: `Pre-order page live at ${priceText}`,
      detail: `Put up a pre-order page with photos and a short video of the printed prototype working, one plain sentence on what the AI does, the privacy promise, and a shipping date about ten weeks out. Take a deposit or the full price, refundable until it ships.` },
    { id: "share", phase: 3, week: 7, day: 2, lane: "customers", label: "First buyers", sublabel: "trial homes first",
      title: "Share with the trial homes and their friends",
      detail: `Send the page to the five trial homes first and ask each to pass it to two friends; then post it where the buyers in the brief already are. Cost: about ${money(currency, 300)} of social ads to test two headlines.` },
    { id: "commit", phase: 3, week: 8, day: 4, lane: "owner", label: "Order batch", sublabel: `${preorders} pre-orders`, gate: phases[3].gate,
      title: `Gate 4: ${preorders} pre-orders, then order the first ${batch.units}`,
      detail: `Pass: ${phases[3].gate}. ${upfront ? `The first batch of ${batch.units} at the landed cost is about ${money(currency, landed * batch.units)}, inside the ${money(currency, upfront)} budget with ${money(currency, upfront - landed * batch.units)} left for tooling and certification.` : ""} ${doubt(3).join(" ")}` },
  ];
  const tasks = raw.map((t) => ({ ...t, detail: t.detail.replace(/\s+/g, " ").trim() }));

  return {
    idea,
    name,
    currency,
    price,
    batch,
    ai: { capability, prototype, production, privacy },
    bom: { lines, parts, assembly, freight, landed, ceiling, margin },
    print,
    phases,
    tasks,
    sharkTests,
    splits,
    compliance,
    launch: { preorders, deadlineWeek: 8, upfront },
  };
}

/** A rough money figure in the plan's own currency, for the diagrams. */
export const planMoney = (p: LaunchPlan, n: number) => money(p.currency, n);
