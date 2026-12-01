// Gate 4a: derive build needs from the session with simple, deterministic rules (no AI).
import type { Session } from "../schemas";
import type { Need, Stage } from "./types";

const DEFAULTS: { stage: Stage; name: string; keywords: string[] }[] = [
  { stage: 1, name: "Assumption mapping", keywords: ["assumption", "risk", "hypothesis", "validation"] },
  { stage: 2, name: "Experiment design", keywords: ["experiment", "a/b test", "pre-order", "waitlist"] },
  { stage: 2, name: "Landing page", keywords: ["landing page", "frontend", "web design", "artifact"] },
  { stage: 3, name: "Requirements doc", keywords: ["prd", "spec", "requirements", "user story"] },
  { stage: 4, name: "Document output", keywords: ["docx", "pdf", "rfq", "brief"] },
  { stage: 5, name: "Spreadsheet model", keywords: ["xlsx", "spreadsheet", "pricing", "financial model"] },
  { stage: 6, name: "Listing and go-to-market", keywords: ["listing", "copywriting", "marketing", "launch", "gtm"] },
];

const TRAITS: { test: RegExp; stage: Stage; name: string; keywords: string[] }[] = [
  { test: /\b(bluetooth|wireless|sensors?)\b/i, stage: 3, name: "Hardware/electronics spec", keywords: ["hardware", "electronics", "bluetooth", "sensor"] },
  { test: /\b(refills?|pods?|subscriptions?)\b/i, stage: 5, name: "Subscription/repeat-purchase model", keywords: ["subscription", "repeat purchase", "retention", "refill"] },
  { test: /\b(food|skin|child)/i, stage: 3, name: "Safety/compliance check", keywords: ["safety", "compliance", "certification", "regulatory"] },
];

const STOPWORDS = new Set(
  ("a an the and or but if then than so of to in on at by for from with without into onto about over under " +
    "what which who whom whose when where why how is are was were be been being do does did done have has had " +
    "will would can could should shall may might must you your yours we our ours they their them it its this that " +
    "these those there here any some all each every more most less least much many very just only also not no yes " +
    "next today now really still even per one two three get got make made stop stops").split(" "),
);

/** Keywords from a question: words with stopwords and very short words removed (no AI). */
export function questionKeywords(question: string, productName: string): string[] {
  const product = new Set(productName.toLowerCase().split(/[^a-z0-9]+/));
  const words = question.toLowerCase().match(/[a-z0-9][a-z0-9-]*/g) ?? [];
  return [...new Set(words.filter((w) => w.length > 2 && !STOPWORDS.has(w) && !product.has(w) && !/^\d+$/.test(w)))].slice(0, 6);
}

export function chosenIdea(s: Session) {
  return s.gate3 ? s.ideas.find((i) => i.id === s.gate3!.chosen_id) ?? null : null;
}

export function deriveNeeds(s: Session): Need[] {
  const idea = chosenIdea(s);
  const needs: Need[] = DEFAULTS.map((d, i) => ({ id: `n${i + 1}`, ...d, source: "default" }));
  let n = needs.length;

  // One need per Shark open question on the chosen idea.
  for (const e of s.panel?.evaluations.filter((x) => x.idea_id === idea?.id) ?? []) {
    const q = e.question.replace(/\s+/g, " ").trim();
    if (!q) continue;
    needs.push({ id: `n${++n}`, stage: 1, name: q.length > 90 ? q.slice(0, 87) + "…" : q, keywords: questionKeywords(q, idea?.name ?? ""), source: "shark" });
  }

  // Trait needs from the product card and the intake answers.
  const text = [idea ? Object.values(idea).filter((v) => typeof v === "string").join(" ") : "", ...Object.values(s.answers)].join(" ");
  for (const t of TRAITS) if (t.test.test(text)) needs.push({ id: `n${++n}`, stage: t.stage, name: t.name, keywords: t.keywords, source: "trait" });
  return needs;
}

export const STAGE_LABEL: Record<Stage, string> = {
  1: "Open questions",
  2: "Demand test",
  3: "Product spec",
  4: "Supplier brief",
  5: "Unit economics",
  6: "Launch",
};
