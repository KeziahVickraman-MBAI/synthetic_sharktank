import type { TankSession } from "./types";

/** Carry only the problem into a fresh run. Existing ideas and their evidence stay in the source. */
export function branchExploration(source: TankSession, fresh: TankSession): TankSession {
  if (!source.brief) throw new Error("Confirm your brief before trying another what-if.");
  return {
    ...fresh,
    mode: source.mode,
    example: source.example,
    answers: structuredClone(source.answers),
    profile: source.profile ? structuredClone(source.profile) : undefined,
    brief: { ...structuredClone(source.brief), provocation: null, persona: null },
    exploration_parent: source.id,
  };
}
