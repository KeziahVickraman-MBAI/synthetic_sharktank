// Turning a model's reply into a stored Idea. Pure: safe on the server, in the browser and in tests.
import type { Driver, Idea, IdeaOp, IdeaSet, ProviderId, Provocation } from "./types";

export interface IdeaReply {
  name: string;
  pitch: string;
  description: string;
  materials: string[];
  length_mm: number;
  width_mm: number;
  height_mm: number;
  form: string;
  analogy?: string;
  change?: string;
}

export interface IdeaMeta {
  id: string; // from newId("i")
  set: IdeaSet;
  op: IdeaOp;
  driver: Driver;
  provider: ProviderId;
  model: string;
  demo: boolean;
  parents?: string[];
  instruction?: string | null;
  card?: Provocation | null;
  planted?: boolean;
  seed?: boolean;
  created_at?: string;
}

const mm = (n: number) => Math.max(1, Math.round(Number.isFinite(n) ? n : 1));

export function makeIdea(reply: IdeaReply, meta: IdeaMeta): Idea {
  return {
    id: meta.id,
    set: meta.set,
    op: meta.op,
    driver: meta.driver,
    provider: meta.provider,
    model: meta.model,
    demo: meta.demo,
    parents: meta.parents ?? [],
    instruction: meta.instruction ?? null,
    card: meta.card ?? null,
    change: reply.change?.trim() || null,
    name: reply.name.trim(),
    pitch: reply.pitch.trim(),
    description: reply.description.trim(),
    materials: reply.materials.map((m) => m.trim()).filter(Boolean),
    dimensions: { length_mm: mm(reply.length_mm), width_mm: mm(reply.width_mm), height_mm: mm(reply.height_mm) },
    form: reply.form.trim(),
    analogy: reply.analogy?.trim() || null,
    planted: meta.planted ?? false,
    seed: meta.seed ?? false,
    pruned: false,
    shortlisted: false,
    model3d: null,
    created_at: meta.created_at ?? new Date().toISOString(),
  };
}

/** "120 × 110 × 95 mm" */
export const dimsText = (i: Pick<Idea, "dimensions">) => `${i.dimensions.length_mm} × ${i.dimensions.width_mm} × ${i.dimensions.height_mm} mm`;

/** The idea as a model sees it in a prompt (content only: never who or what produced it). */
export function ideaPromptText(i: Idea): string {
  return [
    `Name: ${i.name}`,
    `Pitch: ${i.pitch}`,
    `Description: ${i.description}`,
    `Materials: ${i.materials.join(", ")}`,
    `Rough size: ${dimsText(i)}`,
    `Form: ${i.form}`,
  ].join("\n");
}

/** Words for the three drivers of a branch. */
export const DRIVER_LABEL: Record<Driver, string> = { model: "AI model", human: "Human edit", rulebreak: "Rule-break card" };
export const OP_LABEL: Record<IdeaOp, string> = { generate: "Generated", iterate: "Iterated", mutate: "Mutated", merge: "Merged" };
