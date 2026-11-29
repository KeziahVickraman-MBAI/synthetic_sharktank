// Evidence for the report: what each module did in a session.
// Safe to import from both server and browser code.
import type { Session } from "./schemas";

// M4 check: words that signal feasibility or viability thinking. A match is a
// flag for a human to look at, not proof of a violation ("affordable" can be a
// genuine customer desire).
const FEASIBILITY = /\b(feasib\w*|viab\w*|capital|budget\w*|regulat\w*|licen[cs]\w*|compliance|costs?|costly|expensive|cheap\w*|margins?|cash ?flow|investment|capex|overheads?)\b/gi;

const PROSE = ["name", "pitch", "target_customer", "value_proposition", "revenue_model", "why_now", "mutation_note", "core_twist", "riskiest_assumption"] as const;

export function feasibilityTerms(idea: { [K in (typeof PROSE)[number]]?: string }): string[] {
  const text = PROSE.map((k) => idea[k] ?? "").join(" ");
  return [...new Set((text.match(FEASIBILITY) ?? []).map((t) => t.toLowerCase()))];
}

export function sessionMetrics(s: Session) {
  const turns = s.intake.turns;
  const probes = turns.filter((t) => t.q.is_probe);
  const insights = s.discover?.insights ?? [];
  const count = (st: string) => insights.filter((i) => i.status === st).length;
  const developIdeas = s.ideas.filter((i) => i.source === "platform");
  const flagged = developIdeas.map((i) => ({ name: i.name, terms: feasibilityTerms(i) })).filter((x) => x.terms.length);

  return {
    modules: s.modules ?? null,
    technique: s.technique ?? null,
    probing: {
      questions: turns.length - probes.length,
      probes: probes.length,
      triggers: probes.map((p) => p.q.probe_reason),
    },
    insights: {
      observations: s.discover?.observations.length ?? 0,
      proposed: insights.length,
      accepted: count("accepted"),
      edited: count("edited"),
      rejected: count("rejected"),
    },
    hmw: s.define
      ? {
          drafts: s.define.drafts.length,
          chosen: s.define.chosen,
          chosen_from: s.define.chosen_from,
          edited: s.define.edited,
        }
      : null,
    desirability: { ideas: developIdeas.length, flagged },
  };
}
export type SessionMetrics = ReturnType<typeof sessionMetrics>;
