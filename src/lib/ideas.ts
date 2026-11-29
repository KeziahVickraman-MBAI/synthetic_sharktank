import { z } from "zod";
import { newId } from "./store";
import { BLOCK_KEYS, DISTANCES, OPERATORS, type Idea, type IdeaFields, type IdeaSource } from "./schemas";

export function makeIdea(
  fields: Omit<IdeaFields, "distance"> & { distance: Idea["distance"] },
  source: IdeaSource,
  extra: Partial<Idea> = {},
): Idea {
  return {
    ...fields,
    id: newId("idea"),
    source,
    starred: false,
    version: 1,
    parent_id: null,
    derived_by: null,
    edited_by_user: false,
    deleted: false,
    created_at: new Date().toISOString(),
    technique: null,
    ...extra,
  };
}

// What a person may type into the idea form (edit or "add my own idea").
// Everything except name and pitch is optional.
export const EditableIdeaFields = z.object({
  name: z.string().min(1),
  pitch: z.string().min(1),
  target_customer: z.string().default(""),
  value_proposition: z.string().default(""),
  revenue_model: z.string().default(""),
  why_now: z.string().default(""),
  operators: z.array(z.enum(OPERATORS)).default([]),
  blocks_mutated: z.array(z.enum(BLOCK_KEYS)).default([]),
  mutation_note: z.string().default(""),
  distance: z.enum([...DISTANCES, "UNSET"]).default("UNSET"),
  core_twist: z.string().default(""),
  riskiest_assumption: z.string().default(""),
});
