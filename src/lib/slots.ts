// Output slots: the three places where the "AI" produces something.
//   ideas  - the three product proposals
//   regen  - one replacement card at Gate 2
//   panel  - Shark scores, verdicts, questions + the recommendation rationale
// Every slot is filled by fill*() with the SAME data shape, whether it came from the
// Wizard-of-Oz operator or from an AI call. User screens only see the result.
import "server-only";
import { callClaude } from "./llm";
import { newId } from "./store";
import { ideasText, rubricText, sellerText } from "./format";
import { panelIdeas, results } from "./flow";
import {
  IdeasOutput,
  RecommendationOutput,
  SCORE_KEYS,
  SharkEvalOutput,
  type Evaluation,
  type IdeaFields,
  type Session,
  type Slot,
  type Source,
} from "./schemas";
import { SHARKS } from "../../config/sharks";

export function logEvent(s: Session, type: string, detail?: unknown) {
  s.events.push({ at: new Date().toISOString(), type, detail });
}

const producedBy = (s: Session, by: Source) => {
  if (!s.outputs_by.includes(by)) s.outputs_by.push(by);
};

/** Ask for a slot. The operator fills it later; the AI fills it now. */
export async function requestSlot(s: Session, slot: Slot, ideaId?: string) {
  s.pending = { slot, idea_id: ideaId, requested_at: new Date().toISOString() };
  logEvent(s, `${slot}_requested`, { source: s.source, idea_id: ideaId });
  if (s.source === "ai") await runAI(s);
}

// ---------- fill functions (shared by operator and AI) ----------

export function fillIdeas(s: Session, ideas: IdeaFields[], by: Source) {
  if (ideas.length !== 3) throw new Error("Exactly three ideas are needed.");
  for (const f of ideas) s.ideas.push({ ...f, id: newId("idea"), origin: by, status: "new", replaces: null, created_at: new Date().toISOString() });
  s.pending = null;
  producedBy(s, by);
  logEvent(s, "ideas_filled", { by, ideas: ideas.map((i) => i.name) });
}

export function fillRegen(s: Session, idea: IdeaFields, by: Source) {
  const old = s.ideas.find((i) => i.id === s.pending?.idea_id);
  if (!old) throw new Error("No card is waiting to be regenerated.");
  old.status = "replaced";
  s.selected = s.selected.filter((id) => id !== old.id);
  s.ideas.push({ ...idea, id: newId("idea"), origin: by, status: "new", replaces: old.id, created_at: new Date().toISOString() });
  s.pending = null;
  producedBy(s, by);
  logEvent(s, "regen_filled", { by, replaced: old.name, new: idea.name });
}

export function fillPanel(s: Session, evaluations: Evaluation[], rationale: string, by: Source) {
  const ideas = panelIdeas(s);
  for (const idea of ideas)
    for (const sh of SHARKS)
      if (!evaluations.some((e) => e.idea_id === idea.id && e.shark_id === sh.id))
        throw new Error(`Missing ${sh.name}'s scores for "${idea.name}".`);
  for (const e of evaluations)
    for (const k of SCORE_KEYS)
      if (!(e.scores[k] >= 1 && e.scores[k] <= 5)) throw new Error(`Score ${k} must be 1–5.`);
  s.panel = { evaluations, recommendation: { idea_id: "", rationale }, filled_by: by, created_at: new Date().toISOString() };
  s.panel.recommendation.idea_id = results(s)[0].idea.id; // the top-ranked idea
  s.pending = null;
  producedBy(s, by);
  logEvent(s, "panel_filled", { by, recommended: s.ideas.find((i) => i.id === s.panel!.recommendation.idea_id)?.name });
}

// ---------- AI ----------

async function generateIdeas(s: Session, count: number, avoid: IdeaFields[]) {
  const out = await callClaude({
    session: s,
    stage: count === 3 ? "ideas" : "regen",
    promptId: "product_ideas",
    effort: "high",
    schema: IdeasOutput,
    vars: {
      seller: sellerText(s.answers),
      problem: s.problem.text,
      count: String(count),
      avoid: avoid.length ? ideasText(avoid) : "(none)",
    },
    check: (d) => {
      if (d.ideas.length !== count) return `expected exactly ${count} idea(s), got ${d.ideas.length}`;
      if (count === 3 && new Set(d.ideas.map((i) => i.method)).size < 3) return "use a different ideation method for each idea";
      return null;
    },
  });
  return out.ideas;
}

export async function runAI(s: Session) {
  const p = s.pending;
  if (!p) return;
  if (p.slot === "ideas") return fillIdeas(s, await generateIdeas(s, 3, []), "ai");
  if (p.slot === "regen") {
    const others = s.ideas.filter((i) => i.status !== "replaced");
    return fillRegen(s, (await generateIdeas(s, 1, others))[0], "ai");
  }

  // Panel: one call per Shark (in parallel), then one call for the recommendation rationale.
  const ideas = panelIdeas(s);
  const perShark = await Promise.all(
    SHARKS.map(async (sh) => {
      const out = await callClaude({
        session: s,
        stage: `panel:${sh.id}`,
        promptId: "shark_evaluate",
        effort: "medium",
        schema: SharkEvalOutput,
        vars: {
          shark_name: sh.name,
          shark_role: sh.role,
          shark_focus: sh.focus,
          rubric: rubricText(),
          seller: sellerText(s.answers),
          ideas: ideasText(ideas),
          count: String(ideas.length),
        },
        check: (d) => {
          const nums = d.evaluations.map((e) => e.idea_number).sort();
          if (nums.join() !== ideas.map((_, i) => i + 1).join()) return `evaluate each idea exactly once (numbers 1 to ${ideas.length})`;
          for (const e of d.evaluations)
            for (const k of SCORE_KEYS) if (e.scores[k] < 1 || e.scores[k] > 5) return `idea ${e.idea_number}: ${k} must be 1-5`;
          return null;
        },
      });
      return out.evaluations.map(
        (e): Evaluation => ({ shark_id: sh.id, idea_id: ideas[e.idea_number - 1].id, scores: e.scores, verdict: e.verdict, question: e.tough_question }),
      );
    }),
  );
  const evaluations = perShark.flat();

  // Rank first (same code as the results table), then ask for the rationale.
  const draft: Session = { ...s, panel: { evaluations, recommendation: { idea_id: "", rationale: "" }, filled_by: "ai", created_at: "" } };
  const ranked = results(draft);
  const rec = await callClaude({
    session: s,
    stage: "recommendation",
    promptId: "panel_recommendation",
    effort: "medium",
    schema: RecommendationOutput,
    vars: {
      seller: sellerText(s.answers),
      ranking: ranked
        .map((r, i) => `${i + 1}. ${r.idea.name} (D ${r.groups.Desirability}/15, V ${r.groups.Viability}/15, F ${r.groups.Feasibility}/15, total ${r.total}/45)`)
        .join("\n"),
      verdicts: evaluations
        .map((e) => `${SHARKS.find((x) => x.id === e.shark_id)!.name} on ${ideas.find((i) => i.id === e.idea_id)!.name}: ${e.verdict} Question: ${e.question}`)
        .join("\n"),
    },
  });
  fillPanel(s, evaluations, rec.rationale, "ai");
}
