// The quick, synchronous changes a user can make to a session (BUILD.md section 5.1).
// Pure: takes a session and an action, changes the session in place. No I/O, so it is easy to test.
import { EXAMPLE_ANSWERS, EXAMPLE_PROFILE } from "../../../config/tank/questions";
import { buildBrief, splitConstraints } from "./brief";
import { UserError } from "./errors";
import { BRIEF_FIELDS, EMPTY_PROFILE, PROFILE_FIELDS, baselineIdeas, shortlist, type Persona, type Provocation, type RuleBreakKind, type TankSession, RULE_BREAK_KINDS } from "./types";

export const MAX_SHORTLIST = 4;

const event = (s: TankSession, type: string, detail?: unknown) => s.events.push({ at: new Date().toISOString(), type, detail });
const text = (v: unknown, max = 2000) => String(v ?? "").trim().slice(0, max);
const shortId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, "").slice(0, 8);

function ideaOf(s: TankSession, id: unknown) {
  const idea = s.ideas.find((i) => i.id === id);
  if (!idea) throw new UserError("That idea could not be found. Reload the page and try again.");
  return idea;
}

/** The baseline idea closest to the centre of the baseline cluster: the most typical "obvious" answer. */
export function typicalBaseline(s: TankSession) {
  const base = baselineIdeas(s);
  if (!base.length) return null;
  const pts = s.novelty?.points;
  return pts ? [...base].sort((a, b) => (pts[a.id]?.dist ?? 9) - (pts[b.id]?.dist ?? 9))[0] : base[0];
}

export function applyAction(s: TankSession, body: Record<string, unknown>): void {
  const started = s.runs.length > 0 || s.ideas.length > 0;
  switch (body.action) {
    // ---------- Stage 1: brief ----------
    case "generation_settings": {
      if (started) throw new UserError("Start another exploration to change initial industries.");
      const rows = Array.isArray(body.industries) ? body.industries.slice(0, 4) : [];
      s.generation_industries = rows.filter((r): r is Record<string, unknown> => !!r && typeof r === "object").map(r => ({ name: text(r.name, 80), description: text(r.description, 300) })).filter(r => r.name);
      event(s, "generation_settings", { industries: s.generation_industries });
      break;
    }
    case "set_answers": {
      if (started) throw new UserError("The brief is locked once ideas exist. Start a new session to change it.");
      const a = (body.answers ?? {}) as Record<string, unknown>;
      for (const f of BRIEF_FIELDS) if (typeof a[f] === "string") s.answers[f] = (a[f] as string).slice(0, 2000);
      break;
    }
    case "set_profile": {
      if (started) throw new UserError("The brief is locked once ideas exist. Start a new session to change it.");
      const a = (body.profile ?? {}) as Record<string, unknown>;
      s.profile = { ...EMPTY_PROFILE, ...s.profile };
      for (const f of PROFILE_FIELDS) if (typeof a[f] === "string") s.profile[f] = (a[f] as string).slice(0, 2000);
      break;
    }
    case "load_example":
      if (started) throw new UserError("The brief is locked once ideas exist. Start a new session to change it.");
      s.answers = { ...EXAMPLE_ANSWERS };
      s.profile = { ...EXAMPLE_PROFILE };
      s.example = true;
      event(s, "example_loaded");
      break;
    case "confirm_brief": {
      if (started) throw new UserError("The brief is locked once ideas exist. Start a new session to change it.");
      const missing = BRIEF_FIELDS.filter((f) => s.answers[f].trim().length < 3);
      if (missing.length) throw new UserError(`Please answer every question (${missing.length} left).`);
      s.brief = buildBrief(s.answers, s.brief, s.profile);
      event(s, "brief_confirmed", { brief: { ...s.brief, provocation: undefined, persona: undefined }, example: s.example });
      break;
    }
    case "update_brief": {
      if (!s.brief) throw new UserError("Confirm your brief first.");
      if (started) throw new UserError("The brief is locked once ideas exist. Start a new session to change it.");
      const b = (body.brief ?? {}) as Record<string, unknown>;
      for (const f of ["target_user", "problem", "context_of_use", "budget", "challenge"] as const) if (typeof b[f] === "string" && text(b[f])) s.brief[f] = text(b[f]);
      if (Array.isArray(b.constraints)) s.brief.constraints = b.constraints.map((c) => text(c, 300)).filter(Boolean).slice(0, 12);
      else if (typeof b.constraints === "string") s.brief.constraints = splitConstraints(b.constraints);
      event(s, "brief_edited");
      break;
    }

    // ---------- Stage 2: play ----------
    case "choose_provocation": {
      if (!s.brief) throw new UserError("Confirm your brief first.");
      if (started) throw new UserError("Your what-if is locked once ideas exist. Start a new session to try another.");
      let card: Provocation;
      if (typeof body.text === "string") {
        if (text(body.text).length < 8) throw new UserError("Write a sentence describing the what-if you want to explore.");
        card = { id: `card_${shortId()}`, kind: "custom", title: "Your own what-if", text: text(body.text, 400), source: "user" };
      } else {
        const c = (body.card ?? {}) as Partial<Provocation>;
        const dealt = s.play.cards.find((x) => x.id === c.id);
        if (dealt) card = dealt;
        else if (text(c.title) && text(c.text)) {
          const kind = (RULE_BREAK_KINDS as readonly string[]).includes(String(c.kind)) ? (c.kind as RuleBreakKind) : "custom";
          card = { id: text(c.id, 40) || `card_${shortId()}`, kind, title: text(c.title, 80), text: text(c.text, 400), source: c.source === "ai" ? "ai" : c.source === "user" ? "user" : "deck" };
        } else throw new UserError("Pick a what-if card, or write your own.");
      }
      s.brief.provocation = card;
      event(s, "provocation_chosen", card);
      break;
    }
    case "choose_persona": {
      if (!s.brief) throw new UserError("Confirm your brief first.");
      if (started) throw new UserError("The persona is locked once ideas exist. Start a new session to try another.");
      const p = body.persona as Partial<Persona> | null | undefined;
      if (!p) s.brief.persona = null;
      else {
        const dealt = s.play.personas.find((x) => x.id === p.id);
        if (!dealt && !(text(p.name) && text(p.lens))) throw new UserError("Pick one of the personas shown.");
        s.brief.persona = dealt ?? { id: text(p.id, 40) || `persona_${shortId()}`, name: text(p.name, 80), world: text(p.world, 120), lens: text(p.lens, 400), source: p.source === "ai" ? "ai" : "deck" };
      }
      event(s, "persona_chosen", s.brief.persona);
      break;
    }

    // ---------- Stage 3b: tree ----------
    case "plant": {
      const idea = ideaOf(s, body.ideaId);
      idea.planted = true;
      idea.pruned = false;
      if (!idea.parents.some((p) => s.ideas.find((i) => i.id === p)?.planted)) idea.seed = true;
      event(s, "idea_planted", { idea: idea.name });
      break;
    }
    case "prune": {
      const idea = ideaOf(s, body.ideaId);
      idea.pruned = body.on !== false;
      event(s, idea.pruned ? "branch_pruned" : "branch_restored", { idea: idea.name });
      break;
    }

    // ---------- keep: the shortlist (Ideas, Prototype and the Sharks all read this flag) ----------
    case "shortlist": {
      const idea = ideaOf(s, body.ideaId);
      const on = body.on !== false;
      if (on && !idea.shortlisted && shortlist(s).length >= MAX_SHORTLIST) throw new UserError(`You can keep ${MAX_SHORTLIST} ideas. Take one out of Kept first.`);
      idea.shortlisted = on;
      event(s, on ? "idea_shortlisted" : "idea_unshortlisted", { id: idea.id, idea: idea.name, industry: idea.industry ?? null });
      break;
    }

    // ---------- Stage 7: the winning concept ----------
    case "crown": {
      if (!s.panel) throw new UserError("Let the Sharks judge your kept ideas first.");
      const idea = ideaOf(s, body.ideaId);
      if (!s.panel.option_ids.includes(idea.id)) throw new UserError("Choose one of the ideas the Sharks judged.");
      const accepted = idea.id === s.panel.recommendation.idea_id;
      const reason = text(body.reason, 600);
      if (!accepted && reason.length < 3) throw new UserError("You are overruling the panel. Say why in a sentence.");
      const baseline = body.baselineId ? ideaOf(s, body.baselineId) : (s.ideas.find((i) => i.id === s.panel!.control_id) ?? typicalBaseline(s));
      if (baseline && baseline.set !== "baseline") throw new UserError("The comparison design must be one of the baseline ideas.");
      s.winner = { idea_id: idea.id, decision: accepted ? "accepted" : "override", reason, baseline_id: baseline?.id ?? null, decided_at: new Date().toISOString() };
      event(s, "winner_crowned", { id: idea.id, idea: idea.name, decision: s.winner.decision, reason, baseline: baseline?.name });
      break;
    }
    // Retired: GLM and Kimi used to share one lane with a per-session choice. They are separate
    // lanes now, so there is nothing to choose. Accepted and ignored, so an older page still works.
    case "set_open_model":
      break;

    case "uncrown":
      s.winner = null;
      event(s, "winner_cleared");
      break;

    default:
      throw new UserError(`Unknown action: ${String(body.action)}`);
  }
}
