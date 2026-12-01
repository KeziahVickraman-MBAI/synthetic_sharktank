// Sample outputs for the demo case. Used in two places:
// 1. DEMO MODE (Source = AI but no ANTHROPIC_API_KEY): returned instead of a real AI call.
// 2. The operator view's "Insert sample" button, so a Wizard-of-Oz rehearsal needs no typing.
// Pure data and functions: safe in the browser and on the server.
import type { IdeaFields } from "./schemas";
import { CRITERIA, type CriterionId } from "../../config/rubric";
import { SHARKS, type SharkId } from "../../config/sharks";

const IDEAS: IdeaFields[] = [
  {
    name: "GreenThumb Pal",
    pitch: "A clip-on plant sensor that texts you in your plant's own voice when it needs water, light or a move.",
    target_customer: "Young professionals in condos and HDB flats who keep killing their plants",
    problem_solved: "Plants die quietly because owners forget or misread them; existing apps need manual logging.",
    differentiation: "Listings sell bare moisture sensors; this gives the plant a personality and works offline over Bluetooth.",
    price_point: "SGD 39–49, refill fertiliser pods SGD 12",
    method: "Analogy",
    method_detail: "Like a Tamagotchi pet, but the pet is your real plant",
  },
  {
    name: "SnoreSoft Pillow Pad",
    pitch: "A thin pad under your pillowcase that hears snoring and gently vibrates you onto your side.",
    target_customer: "Couples where one partner snores; light sleepers",
    problem_solved: "Snoring disrupts both partners' sleep; earplugs and apps don't stop it.",
    differentiation: "On-device AI, no phone or cloud needed, fits any pillow; competitors are bulky wearables.",
    price_point: "SGD 79–99, replacement covers SGD 15",
    method: "SCAMPER",
    method_detail: "Combine: a pillow + a sleep tracker + a haptic nudge",
  },
  {
    name: "FocusCube",
    pitch: "A palm-sized cube you flip to start focus, break or 'do not disturb' modes, with a quiet AI coach.",
    target_customer: "Remote and hybrid workers; students preparing for exams",
    problem_solved: "Phone-based focus apps are themselves the distraction.",
    differentiation: "A physical, phone-free ritual; each face is a mode, and add-on faces can be bought later.",
    price_point: "SGD 59–69, add-on mode faces SGD 9",
    method: "TRIZ",
    method_detail: "Principle 1: Segmentation (split a focus app into physical faces)",
  },
];

const EXTRA: IdeaFields[] = [
  {
    name: "Kopi Pace Lid",
    pitch: "A smart cup lid that tracks your caffeine through the day and glows when it's time to switch to water.",
    target_customer: "Office workers who drink 3+ coffees a day",
    problem_solved: "People lose track of caffeine and sleep badly without knowing why.",
    differentiation: "Fits standard reusable cups; no other listing measures what you actually drink.",
    price_point: "SGD 35–45",
    method: "Random word",
    method_detail: "Lighthouse: a light that warns before you hit the rocks",
  },
  {
    name: "TravelPaw Feeder Dock",
    pitch: "A dock that turns any bowl into a portion-controlled feeder you can top up by voice note from abroad.",
    target_customer: "Pet owners who travel for work",
    problem_solved: "Owners rely on neighbours and worry about over- or under-feeding while away.",
    differentiation: "Works with the pet's own bowl; existing feeders replace the bowl and are bulky.",
    price_point: "SGD 89–109, food cartridges SGD 18",
    method: "SCAMPER",
    method_detail: "Adapt: a coffee pod machine's cartridge idea applied to pet food",
  },
  {
    name: "Quiet Notes Stone",
    pitch: "A pebble-sized recorder that only saves the 30 seconds before you tap it, so nothing else is ever kept.",
    target_customer: "Privacy-conscious professionals",
    problem_solved: "People want to capture ideas but distrust always-on recorders and cloud apps.",
    differentiation: "Privacy by design: no continuous storage, offline transcription.",
    price_point: "SGD 69–79",
    method: "TRIZ",
    method_detail: "Principle 10: Prior action (buffer first, keep only on demand)",
  },
];

export const sampleIdeas = (): IdeaFields[] => IDEAS.map((i) => ({ ...i }));

export function sampleExtra(avoidNames: string[]): IdeaFields {
  return { ...(EXTRA.find((e) => !avoidNames.includes(e.name)) ?? EXTRA[0]) };
}

// Deterministic "random" scores, so the same idea always gets the same sample scores.
function hash(text: string) {
  let h = 0;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

const VERDICT: Record<SharkId, (n: string) => string> = {
  ecommerce: (n) =>
    `${n} would stand out in a crowded gadget category, and the add-on angle suits marketplace bundles. The listing needs a crisp hero video to explain it in three seconds. I'd watch for copycats within a quarter.`,
  opsfin: (n) =>
    `Your OEM partners can likely adapt existing parts for ${n}, which keeps tooling costs down. Margin looks workable if the add-ons carry it. Returns could hurt if the AI feature disappoints in week one.`,
  market: (n) =>
    `I can see who wants ${n} and why, and it gives your current buyers a reason to come back. Demand needs proof beyond enthusiasm. A pre-order page would tell you fast.`,
};
const QUESTION: Record<SharkId, (n: string) => string> = {
  ecommerce: (n) => `What stops a bigger seller from listing a cheaper copy of ${n} next month?`,
  opsfin: (n) => `What is the landed unit cost of ${n} at 500 units, and what if it's 30% higher?`,
  market: (n) => `Will demand for ${n} hold beyond the launch buzz, and how many current customers would pre-order today?`,
};

export function sampleEvaluation(sharkId: SharkId, ideaNames: string[]) {
  return ideaNames.map((name, i) => {
    const scores = Object.fromEntries(
      CRITERIA.map((c) => [c, 2 + (hash(`${name}|${sharkId}|${c}`) % 4)]), // 2..5
    ) as Record<CriterionId, number>;
    return { idea_number: i + 1, scores, verdict: VERDICT[sharkId](name), tough_question: QUESTION[sharkId](name) };
  });
}

export const sampleRationale = (topName: string) =>
  `Focus on ${topName} first. It scored best across the panel, combining a clear customer pain with a product your current OEM partners can adapt, and it builds in a reason to buy again. The main risk raised by the Sharks is whether demand holds beyond the launch buzz, so test it with a small pre-order run before committing the full SGD 30k budget.`;

/** DEMO MODE replies, keyed by prompt id. */
export async function mockResponse(promptId: string, vars: Record<string, string>): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 900)); // feel like a real call
  switch (promptId) {
    case "product_ideas": {
      if (vars.count === "3") return { ideas: sampleIdeas() };
      const avoid = [...IDEAS, ...EXTRA].map((i) => i.name).filter((n) => vars.avoid?.includes(n));
      return { ideas: [sampleExtra(avoid)] };
    }
    case "shark_evaluate": {
      const names = [...vars.ideas.matchAll(/^name: (.*)$/gm)].map((m) => m[1]);
      const shark = SHARKS.find((s) => s.name === vars.shark_name)!;
      return { evaluations: sampleEvaluation(shark.id, names) };
    }
    case "panel_recommendation": {
      const top = vars.ranking.match(/^1\. (.*?) \(/m)?.[1] ?? "the top idea";
      return { rationale: sampleRationale(top) };
    }
    default:
      throw new Error(`No demo response for prompt "${promptId}"`);
  }
}
