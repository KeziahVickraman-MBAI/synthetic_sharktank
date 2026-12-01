// DVF rubric (PLACEHOLDER, to be refined by the team). Shown on the "How we score" panel.
// Every criterion is scored 1-5. Anchors describe 1, 3 and 5.
export const GROUPS = ["Desirability", "Viability", "Feasibility"] as const;
export type Group = (typeof GROUPS)[number];

export const RUBRIC = [
  { id: "D1", group: "Desirability", label: "Clear customer pain",
    anchors: { 1: "No clear pain; a nice-to-have at best.", 3: "A real but mild or occasional pain.", 5: "A frequent, strongly felt pain customers already complain about." } },
  { id: "D2", group: "Desirability", label: "Differentiation from existing listings",
    anchors: { 1: "Near-identical products are already listed.", 3: "Some differences, but easy to copy.", 5: "Clearly different; no close listing exists." } },
  { id: "D3", group: "Desirability", label: "Fit with seller's current customers",
    anchors: { 1: "A different audience entirely.", 3: "Partial overlap with current buyers.", 5: "A natural next buy for current customers." } },
  { id: "V1", group: "Viability", label: "Margin potential",
    anchors: { 1: "Under 20% gross margin likely.", 3: "Around 30–40% gross margin.", 5: "50%+ gross margin achievable." } },
  { id: "V2", group: "Viability", label: "Repeat purchase / bundling potential",
    anchors: { 1: "One-off purchase, nothing to add on.", 3: "Some accessories or occasional re-buys.", 5: "Built-in refills, subscription or a natural bundle." } },
  { id: "V3", group: "Viability", label: "Shipping & returns risk (higher = lower risk)",
    anchors: { 1: "Bulky, fragile or likely to be returned.", 3: "Moderate size or return risk.", 5: "Small, robust, low return risk." } },
  { id: "F1", group: "Feasibility", label: "Can be sourced via seller's current supplier setup",
    anchors: { 1: "Needs a new kind of supplier or new technology.", 3: "Current suppliers, with real modification.", 5: "Current suppliers can make it almost as-is." } },
  { id: "F2", group: "Feasibility", label: "Regulatory/safety complexity (higher = simpler)",
    anchors: { 1: "Needs special certification (e.g. medical, child safety).", 3: "Standard certifications (battery, radio registration).", 5: "Nothing beyond standard consumer rules." } },
  { id: "F3", group: "Feasibility", label: "Time to first batch",
    anchors: { 1: "More than 9 months.", 3: "About 3–6 months.", 5: "Under 8 weeks." } },
] as const;

export type CriterionId = (typeof RUBRIC)[number]["id"];
export const CRITERIA = RUBRIC.map((c) => c.id) as CriterionId[];
