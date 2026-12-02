// Sessions: create (POST), read or list (GET), and every participant action (PATCH).
// Every action is written to the session's event log, which the export includes.
import { checkpoint, undoLast } from "@/lib/undo";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { EPHEMERAL_STORAGE, getSession, getSettings, listSessions, loadSession, newId, saveSession } from "@/lib/store";
import { handle } from "@/lib/api";
import { IdeaOutput, type Condition, type Session } from "@/lib/schemas";
import { composeProblem, draftProblem } from "@/lib/flow";
import { logEvent } from "@/lib/slots";
import { MOCK } from "@/lib/llm";
import { DEMO_CASE, EMPTY_ANSWERS, QUESTIONS } from "../../../../config/questions";
import type { ExportBlock, SweepBlock } from "@/lib/skills/types";

const emptySweep = (index_version: string): SweepBlock => ({
  mode: "cached", index_version, needs_generated: [], needs_edits: [], results: [], decisions: [],
  confirmed_at: null, needs: [], candidates: {}, searched_at: null,
});
const MAX_BLOCK = 400_000; // characters; keeps a session small enough to store

const Parts = z.object({ customer: z.string(), need: z.string(), goal: z.string() });
// Participants may leave method fields empty when typing their own idea.
const EditableIdea = IdeaOutput.extend({
  method: z.string().default("(entered by participant)"),
  method_detail: z.string().default(""),
  target_customer: z.string().default(""),
  problem_solved: z.string().default(""),
  differentiation: z.string().default(""),
  price_point: z.string().default(""),
});

export async function GET(req: NextRequest) {
  return handle(async () => {
    const id = req.nextUrl.searchParams.get("id");
    return id ? getSession(id) : listSessions();
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { kind, condition, demo } = (await req.json()) as { kind: Session["kind"]; condition: Condition; demo?: boolean };
    if (!["flow", "score"].includes(kind)) throw new Error("kind must be flow or score");
    if (!["human_only", "chatgpt", "our_tool"].includes(condition)) throw new Error("Unknown condition");
    const settings = await getSettings();
    const empty = { customer: "", need: "", goal: "" };
    const s: Session = {
      id: newId("s"),
      version: 3,
      created_at: new Date().toISOString(),
      kind,
      condition,
      // The built-in demo always runs on the AI source (scripted sample outputs without an API key).
      // Without shared storage the operator could never reach the participant, so use AI there too.
      source: demo || EPHEMERAL_STORAGE ? "ai" : settings.default_source,
      mock: MOCK,
      answers: demo ? { ...DEMO_CASE } : { ...EMPTY_ANSWERS },
      demo_case_loaded: !!demo,
      answers_confirmed: false,
      problem: { draft: empty, parts: empty, text: "", confirmed: false },
      ideas: [],
      ideas_reviewed: false,
      selected: [],
      gate2_confirmed: false,
      pending: null,
      panel: null,
      panel_reviewed: false,
      gate3: null,
      outputs_by: [],
      events: [],
      prompt_versions_used: {},
    };
    logEvent(s, "session_created", { kind, condition, source: s.source, mock: s.mock, demo: !!demo });
    await saveSession(s);
    return s;
  });
}

export async function PATCH(req: NextRequest) {
  return handle(async () => {
    const body = await req.json();
    const s = await loadSession(body.id, body.snapshot);
    const idea = () => {
      const i = s.ideas.find((x) => x.id === body.ideaId);
      if (!i) throw new Error("Idea not found");
      return i;
    };

    const undoLabels: Record<string, string> = {
      load_demo: "load example", confirm_answers: "build brief", confirm_problem: "confirm brief",
      idea_edit: "edit pitch", idea_discard: "set pitch aside", idea_restore: "restore pitch",
      select_all: "select all pitches", toggle_select: "change selection", confirm_gate2: "send pitches to panel", gate3: "confirm product",
      add_idea: "add pitch", remove_idea: "remove pitch", confirm_entry: "send pitches to panel",
    };
    if (undoLabels[body.action]) {
      if (s.pending) throw new Error("Wait for the current generation to finish before changing your pitches.");
      checkpoint(s, undoLabels[body.action]);
    }
    switch (body.action) {
      case "undo": {
        const label = s.undo?.label;
        undoLast(s);
        logEvent(s, "action_undone", { label });
        break;
      }
      // ---------- Questions ----------
      case "set_answers": // autosave while typing (the operator view shows it live)
        for (const q of QUESTIONS) if (typeof body.answers?.[q.id] === "string") s.answers[q.id] = body.answers[q.id];
        break;
      case "load_demo":
        s.answers = { ...DEMO_CASE };
        s.demo_case_loaded = true;
        logEvent(s, "demo_case_loaded");
        break;
      case "confirm_answers":
        if (QUESTIONS.some((q) => !s.answers[q.id].trim())) throw new Error("Please answer all six questions.");
        s.answers_confirmed = true;
        s.problem.draft = draftProblem(s.answers);
        s.problem.parts = { ...s.problem.draft };
        s.problem.text = composeProblem(s.problem.parts);
        logEvent(s, "answers_confirmed", { answers: s.answers, demo_case_loaded: s.demo_case_loaded });
        break;

      case "edit_answers": // "Edit answers" link on Gate 1: back to Questions (only before Gate 1 is confirmed)
        if (s.problem.confirmed) throw new Error("The problem is already confirmed; answers can no longer be changed.");
        s.answers_confirmed = false;
        logEvent(s, "answers_reopened");
        break;

      // ---------- Gate 1 ----------
      case "set_problem":
        s.problem.parts = Parts.parse(body.parts);
        s.problem.text = composeProblem(s.problem.parts);
        break;
      case "confirm_problem": {
        s.problem.parts = Parts.parse(body.parts);
        s.problem.text = composeProblem(s.problem.parts);
        s.problem.confirmed = true;
        const d = s.problem.draft;
        const p = s.problem.parts;
        logEvent(s, "gate1_confirmed", {
          draft: composeProblem(d),
          final: s.problem.text,
          edited: { customer: d.customer !== p.customer, need: d.need !== p.need, goal: d.goal !== p.goal },
        });
        break;
      }

      // ---------- Three ideas / Gate 2 ----------
      case "ideas_reviewed":
        s.ideas_reviewed = true;
        logEvent(s, "ideas_reviewed");
        break;
      case "idea_keep":
        idea().status = idea().status === "edited" ? "edited" : "kept";
        logEvent(s, "idea_kept", { idea: idea().name });
        break;
      case "idea_edit": {
        const before = { ...idea() };
        Object.assign(idea(), EditableIdea.parse(body.fields), { status: "edited" });
        logEvent(s, "idea_edited", { before: before.name, after: idea().name, fields: body.fields });
        break;
      }
      case "idea_discard":
        idea().status = "discarded";
        s.selected = s.selected.filter((id) => id !== body.ideaId);
        logEvent(s, "idea_discarded", { idea: idea().name });
        break;
      case "idea_restore":
        idea().status = "kept";
        logEvent(s, "idea_restored", { idea: idea().name });
        break;
      case "select_all": {
        const eligible = s.ideas.filter(i => i.status !== "discarded" && i.status !== "replaced");
        if (eligible.length < 1 || eligible.length > 3) throw new Error("Select 1 to 3 ideas for the Shark Panel.");
        s.selected = eligible.map(i => i.id);
        logEvent(s, "ideas_selected", { selected: s.selected });
        break;
      }
      case "toggle_select": {
        const i = idea();
        if (i.status === "discarded") throw new Error("Restore the idea before selecting it.");
        if (s.selected.includes(i.id)) s.selected = s.selected.filter((x) => x !== i.id);
        else if (s.selected.length >= 3) throw new Error("Select at most three ideas.");
        else s.selected.push(i.id);
        break;
      }
      case "confirm_gate2": {
        if (s.selected.length < 1 || s.selected.length > 3) throw new Error("Select 1 to 3 ideas for the Shark Panel.");
        if (!s.ideas_reviewed) {
          s.ideas_reviewed = true;
          logEvent(s, "ideas_reviewed");
        }
        s.gate2_confirmed = true;
        logEvent(s, "gate2_confirmed", {
          selected: s.selected.map((id) => s.ideas.find((i) => i.id === id)?.name),
          cards: s.ideas.map((i) => ({ name: i.name, origin: i.origin, status: i.status, selected: s.selected.includes(i.id) })),
        });
        break;
      }

      // ---------- Score an idea: participant enters ideas ----------
      case "add_idea": {
        if (s.ideas.length >= 3) throw new Error("Up to three ideas can be scored at once.");
        const f = EditableIdea.parse(body.fields);
        s.ideas.push({ ...f, method: f.method as never, id: newId("idea"), origin: "participant", status: "new", replaces: null, created_at: new Date().toISOString() });
        logEvent(s, "idea_entered", { idea: f.name });
        break;
      }
      case "remove_idea":
        s.ideas = s.ideas.filter((i) => i.id !== body.ideaId);
        break;
      case "confirm_entry":
        if (s.ideas.length < 1) throw new Error("Add at least one idea.");
        s.selected = s.ideas.map((i) => i.id);
        s.gate2_confirmed = true;
        logEvent(s, "entry_confirmed", { ideas: s.ideas.map((i) => i.name) });
        break;

      // ---------- Panel / Gate 3 ----------
      case "panel_reviewed":
        s.panel_reviewed = true;
        logEvent(s, "panel_reviewed");
        break;
      case "gate3": {
        if (!s.panel) throw new Error("No panel results yet.");
        const rec = s.panel.recommendation.idea_id;
        const override = body.decision === "override";
        const chosen = override ? String(body.chosen_id) : rec;
        if (!s.selected.includes(chosen)) throw new Error("Choose one of the judged ideas.");
        const reason = String(body.reason ?? "").trim();
        if (override && chosen === rec) throw new Error("Pick a different idea to override, or accept the recommendation.");
        if (override && !reason) throw new Error("Please say why you are choosing differently.");
        if (!s.panel_reviewed) {
          s.panel_reviewed = true;
          logEvent(s, "panel_reviewed");
        }
        s.gate3 = { decision: override ? "override" : "accepted", chosen_id: chosen, reason };
        logEvent(s, "gate3", {
          decision: s.gate3.decision,
          recommended: s.ideas.find((i) => i.id === rec)?.name,
          chosen: s.ideas.find((i) => i.id === chosen)?.name,
          reason,
        });
        break;
      }
      // ---------- After the Recommendation: Skill Sweeper and build-skill export ----------
      case "sweep_open": // Gate 4a opened for the first time: record the generated needs
        if (!s.gate3) throw new Error("Finish Gate 3 first.");
        s.sweep = { ...emptySweep(String(body.index_version)), needs_generated: body.needs_generated, needs: body.needs };
        logEvent(s, "sweep_opened", { needs: body.needs?.length });
        break;
      case "sweep_run": { // search done (cached or live): the edited needs and the results
        if (!s.sweep) throw new Error("Open the needs review first.");
        if (JSON.stringify(body).length > MAX_BLOCK) throw new Error("Sweep results too large.");
        Object.assign(s.sweep, {
          mode: body.mode,
          index_version: String(body.index_version),
          needs: body.needs,
          needs_edits: body.needs_edits,
          results: body.results,
          candidates: body.candidates,
          searched_at: new Date().toISOString(),
          confirmed_at: null,
        });
        // Keep decisions only for needs that still exist.
        s.sweep.decisions = s.sweep.decisions.filter((d) => s.sweep!.needs.some((n) => n.id === d.need_id));
        logEvent(s, "sweep_run", { mode: body.mode, needs: body.needs?.length, gaps: body.results?.filter((r: { gap: boolean }) => r.gap).length });
        break;
      }
      case "sweep_confirm": {
        if (!s.sweep) throw new Error("Run the sweep first.");
        const decisions = body.decisions as SweepBlock["decisions"];
        const missing = s.sweep.needs.filter((n) => !decisions.some((d) => d.need_id === n.id));
        if (missing.length) throw new Error(`Decide on every need first (${missing.length} left).`);
        s.sweep.decisions = decisions;
        s.sweep.confirmed_at = new Date().toISOString();
        logEvent(s, "skill_map_confirmed", { decisions: decisions.map((d) => ({ need: d.need_id, decision: d.decision, skill: d.skill })) });
        break;
      }
      case "sweep_skip":
        s.sweep = { ...(s.sweep ?? emptySweep(String(body.index_version))), mode: "skipped", confirmed_at: null };
        logEvent(s, "sweep_skipped");
        break;
      case "export_log": {
        const e = body.export as ExportBlock;
        if (JSON.stringify(e).length > MAX_BLOCK) throw new Error("Export too large to log.");
        s.export = { ...e, exported_at: new Date().toISOString() };
        logEvent(s, "build_skill_exported", { slug: e.slug, format: e.format, files: e.files });
        break;
      }
      default:
        throw new Error(`Unknown action: ${body.action}`);
    }
    await saveSession(s);
    return s;
  });
}
