// Stage 1: turn the questionnaire answers into the structured product brief (JSON),
// and render the brief as the text block every prompt uses. Pure functions.
import { PROFILE_FIELDS, type Brief, type BriefAnswers, type ProfileAnswers } from "./types";
import { PROFILE_QUESTIONS } from "../../../config/tank/questions";

const clean = (t: string) => t.replace(/\s+/g, " ").trim();
const firstSentence = (t: string) => clean(t).split(/(?<=[.!?])\s/)[0]?.replace(/[.!?]+$/, "") ?? "";
/** Lower-case the first letter unless the word is an acronym or a proper noun we cannot judge. */
const lowerFirst = (t: string) => (t && /^[A-Z][a-z]/.test(t) && !/^(I|Singapore|HDB)\b/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

/** Constraints as a list: one per line, or split on semicolons / sentences when written as a paragraph. */
export function splitConstraints(text: string): string[] {
  const lines = text.split(/\n+/).map(clean).filter(Boolean);
  const parts = lines.length > 1 ? lines : clean(text).split(/;\s*|(?<=[.!?])\s+/);
  return parts.map((p) => p.replace(/^[-•*\d.)\s]+/, "").replace(/[.;]+$/, "").trim()).filter(Boolean);
}

export function composeChallenge(a: Pick<BriefAnswers, "target_user" | "problem">): string {
  const who = lowerFirst(firstSentence(a.target_user)) || "[who it is for]";
  const problem = lowerFirst(firstSentence(a.problem)) || "[the problem]";
  return `How might we design a new physical product for ${who}, so that this stops happening: ${problem}?`;
}

/** Build the structured brief. Keeps the Stage 2 choices if the brief is being rebuilt. */
export function buildBrief(a: BriefAnswers, prev?: Brief | null, profile?: Partial<ProfileAnswers> | null): Brief {
  const filled = Object.fromEntries(PROFILE_FIELDS.flatMap((f) => (clean(profile?.[f] ?? "") ? [[f, clean(profile![f]!)]] : [])));
  return {
    target_user: clean(a.target_user),
    problem: clean(a.problem),
    context_of_use: clean(a.context),
    constraints: splitConstraints(a.constraints),
    budget: clean(a.budget),
    challenge: composeChallenge(a),
    provocation: prev?.provocation ?? null,
    persona: prev?.persona ?? null,
    ...(Object.keys(filled).length ? { profile: filled } : {}),
  };
}

/** The plain brief, as every model sees it (no provocation or persona: this is the BASELINE view). */
/**
 * The one product scope of the platform (team decision 2026-12-08). It leads the brief text, so
 * every prompt that receives the brief (cards, personas, ideas, branches, Sharks) works inside it.
 */
export const PRODUCT_SCOPE =
  "Product scope (fixed): AI-native tech hardware for the home, to be sold online by a small e-commerce store owner. AI-native means the AI does the device's main job: it listens, sees, understands, summarises, translates, explains or talks, the way the Plaud NotePin records a conversation and hands back the summary. A sensor that only sends an alert is not enough. Every idea is a physical device used at home. Not plants, planters, furniture, decor, storage or other plain household items; not an app or a service on its own. If the brief below says no electronics, read it as: keep the electronics simple, cheap and off the shelf.";

export function briefText(b: Brief): string {
  const profile = PROFILE_QUESTIONS.filter((q) => b.profile?.[q.id]).map((q) => `- ${q.label} ${b.profile![q.id]}`);
  return [
    PRODUCT_SCOPE,
    `Target user: ${b.target_user}`,
    `Problem: ${b.problem}`,
    `Context of use: ${b.context_of_use}`,
    `Constraints:\n${b.constraints.map((c) => `- ${c}`).join("\n") || "- (none given)"}`,
    `Budget: ${b.budget}`,
    `Challenge: ${b.challenge}`,
    ...(profile.length ? [`Product profile (from the store owner; respect it):\n${profile.join("\n")}`] : []),
  ].join("\n");
}

/** The Stage 2 additions, for PLATFORM prompts. */
export function playText(b: Brief): { provocation: string; persona: string } {
  return {
    provocation: b.provocation ? `${b.provocation.title}: ${b.provocation.text}` : "(none chosen)",
    persona: b.persona ? `${b.persona.name} (${b.persona.world}). ${b.persona.lens}` : "(none chosen)",
  };
}

/** The brief exactly as stored, for the "view as JSON" toggle and exports. */
export const briefJSON = (b: Brief) => JSON.stringify(b, null, 2);
