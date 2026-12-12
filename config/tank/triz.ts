// TRIZ: Altshuller's 40 inventive principles, for the engine's ideas (tank_area_ideas v1.6+).
// TRIZ resolves a contradiction ("making it better at X makes it worse at Y") instead of trading one
// side away, which is how an idea can be new AND buildable. The server hands each idea one principle
// (never repeated in a session while the list allows); the model names the brief's contradiction and
// uses the principle to resolve it. The hints are this project's own, written for an AI home device.
// Used ONLY by the engine's ideas and the "Make it buildable (TRIZ)" improve button, never by the
// direct AI chat or the "what any AI suggests" answers.

export interface TrizPrinciple {
  n: number;
  name: string;
  /** What the principle means for a small AI device in a home, in one line. */
  hint: string;
}

export const TRIZ_PRINCIPLES: readonly TrizPrinciple[] = [
  { n: 1, name: "Segmentation", hint: "split the device or its job into independent parts that can sit in different places or act at different times" },
  { n: 2, name: "Taking out", hint: "remove the troublesome part or property and keep only the part that is needed" },
  { n: 3, name: "Local quality", hint: "make each part, place or moment behave differently instead of the same everywhere" },
  { n: 4, name: "Asymmetry", hint: "make the device lopsided on purpose: one side, user or direction gets different treatment" },
  { n: 5, name: "Merging", hint: "join it with an object or action that already happens at the same moment" },
  { n: 6, name: "Universality", hint: "let one part do several jobs so other parts can be dropped" },
  { n: 7, name: "Nested doll", hint: "put one thing inside another, or let it pass through a cavity of another" },
  { n: 8, name: "Anti-weight", hint: "offset a burden by pairing it with something that carries or lifts it" },
  { n: 9, name: "Preliminary anti-action", hint: "act against the harm before it happens" },
  { n: 10, name: "Preliminary action", hint: "do the needed work, fully or partly, before it is needed" },
  { n: 11, name: "Beforehand cushioning", hint: "prepare a fallback for the moment it fails" },
  { n: 12, name: "Equipotentiality", hint: "remove the need to lift, carry or reach: bring the job to where the person already is" },
  { n: 13, name: "The other way round", hint: "invert the action: the object moves instead of the person, or it asks instead of being asked" },
  { n: 14, name: "Curvature", hint: "swap straight, linear or flat for round, rotary or cyclic" },
  { n: 15, name: "Dynamics", hint: "let it change shape or behaviour to fit each moment" },
  { n: 16, name: "Partial or excessive action", hint: "do slightly less or slightly more than asked when exactly 100% is hard" },
  { n: 17, name: "Another dimension", hint: "move the job into another dimension: from a line to a surface, from one moment to over time" },
  { n: 18, name: "Mechanical vibration", hint: "use vibration, rhythm or oscillation as the signal or the action" },
  { n: 19, name: "Periodic action", hint: "act in pulses or at set intervals instead of all the time" },
  { n: 20, name: "Continuity of useful action", hint: "keep the useful part working all the time and remove idle or empty steps" },
  { n: 21, name: "Skipping", hint: "do the harmful or unpleasant step very fast so it barely registers" },
  { n: 22, name: "Blessing in disguise", hint: "turn the harmful factor into the useful one" },
  { n: 23, name: "Feedback", hint: "add or change a feedback loop so the result steers the next action" },
  { n: 24, name: "Intermediary", hint: "use a go-between object or step that can be removed afterwards" },
  { n: 25, name: "Self-service", hint: "let it serve or maintain itself, using its own waste or idle time" },
  { n: 26, name: "Copying", hint: "use a cheap copy, image or model instead of the real, costly or fragile thing" },
  { n: 27, name: "Cheap short-living objects", hint: "replace an expensive durable part with cheap ones that are thrown away or reused" },
  { n: 28, name: "Mechanics substitution", hint: "replace a mechanical means with sensing: sound, light, heat, smell or fields" },
  { n: 29, name: "Pneumatics and hydraulics", hint: "use air or liquid instead of solid parts" },
  { n: 30, name: "Flexible shells and thin films", hint: "use a thin flexible layer instead of a rigid body" },
  { n: 31, name: "Porous materials", hint: "use holes, pores or gaps so something can pass, be stored or be absorbed" },
  { n: 32, name: "Colour changes", hint: "change colour or transparency to show state without a screen" },
  { n: 33, name: "Homogeneity", hint: "make interacting things of the same material or kind" },
  { n: 34, name: "Discarding and recovering", hint: "let a part disappear once its job is done, or restore it in use" },
  { n: 35, name: "Parameter changes", hint: "change a physical or behavioural state: how firm, how loud, how often" },
  { n: 36, name: "Phase transitions", hint: "use the moment a state changes (on to off, full to empty, arriving to leaving)" },
  { n: 37, name: "Thermal expansion", hint: "use change with heat, or more generally change with load, as the mechanism" },
  { n: 38, name: "Strong oxidants", hint: "intensify the environment the device works in: a stronger, enriched version of the signal it uses" },
  { n: 39, name: "Inert atmosphere", hint: "work in a neutral, quiet or idle state and only wake for the event" },
  { n: 40, name: "Composite materials", hint: "combine materials or methods that cover each other's weaknesses" },
];

export const trizText = (p: TrizPrinciple) => `TRIZ principle ${p.n}, ${p.name}: ${p.hint}`;
export const trizLabel = (p: TrizPrinciple) => `${p.n}. ${p.name}`;

/** `n` principles, avoiding those already used (labels as trizLabel) and those picked earlier in this call, while the list allows. */
export function pickTriz(n: number, used: readonly string[], rng: () => number = Math.random): TrizPrinciple[] {
  const taken = new Set(used);
  const out: TrizPrinciple[] = [];
  for (let k = 0; k < n; k++) {
    const fresh = TRIZ_PRINCIPLES.filter((p) => !taken.has(trizLabel(p)));
    const from = fresh.length ? fresh : TRIZ_PRINCIPLES;
    const p = from[Math.floor(rng() * from.length)];
    out.push(p);
    taken.add(trizLabel(p));
  }
  return out;
}

/** The "Make it buildable (TRIZ)" improve instruction (at most 300 characters, the augment limit). */
export const TRIZ_BUILDABLE =
  "Make it buildable without losing what makes it new (TRIZ). Name the contradiction that makes it hard to build or sell, then resolve it with one TRIZ inventive principle (say which) instead of trading the new part away. Keep the same job and buyer.";
