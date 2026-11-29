// Sessions: create (POST), read or list (GET), and user edits (PATCH).
// PATCH covers every non-AI change: own idea, summary edits, insight decisions (M2),
// the chosen "How might we" statement (M1), baseline edits, and idea card actions.
import type { NextRequest } from "next/server";
import { createSession, getSession, listSessions, saveSession } from "@/lib/store";
import { handle } from "@/lib/api";
import { BaselineModelOutput, type PathId } from "@/lib/schemas";
import { EditableIdeaFields, makeIdea } from "@/lib/ideas";

export async function GET(req: NextRequest) {
  return handle(async () => {
    const id = req.nextUrl.searchParams.get("id");
    return id ? getSession(id) : listSessions();
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { path } = (await req.json()) as { path: PathId };
    if (path !== "A" && path !== "B") throw new Error("path must be A or B");
    return createSession(path);
  });
}

export async function PATCH(req: NextRequest) {
  return handle(async () => {
    const body = await req.json();
    const s = getSession(body.id);
    const findIdea = () => {
      const idea = s.ideas.find((i) => i.id === body.ideaId);
      if (!idea) throw new Error("Idea not found");
      return idea;
    };

    switch (body.action) {
      case "set_own_idea":
        s.intake.has_own_idea = Boolean(body.has_own_idea);
        s.intake.own_idea_text = String(body.own_idea_text ?? "");
        break;
      case "set_summary":
        s.intake.summary = String(body.summary);
        s.intake.summary_confirmed = Boolean(body.confirm);
        break;
      // ---------- M2: insights ----------
      case "insight_set": {
        const ins = s.discover?.insights.find((i) => i.id === body.insightId);
        if (!ins) throw new Error("Insight not found");
        if (body.status === "edited") {
          ins.text = String(body.text ?? "").trim() || ins.original;
          ins.status = ins.text === ins.original ? "accepted" : "edited";
        } else if (["pending", "accepted", "rejected"].includes(body.status)) {
          ins.status = body.status;
          if (body.status !== "rejected") ins.text = ins.original;
        } else throw new Error("Unknown insight status");
        break;
      }
      case "insights_confirm":
        if (!s.discover) throw new Error("No insights yet");
        if (s.discover.insights.some((i) => i.status === "pending")) throw new Error("Decide on every insight first.");
        s.discover.confirmed = true;
        break;
      // ---------- M1: "How might we" ----------
      case "hmw_choose": {
        if (!s.define) throw new Error("No drafts yet");
        const text = String(body.text ?? "").trim();
        if (!text) throw new Error("The problem statement is empty");
        const from = typeof body.from === "number" ? body.from : null;
        s.define.chosen = text;
        s.define.chosen_from = from;
        s.define.edited = from !== null && text !== s.define.drafts[from]?.text.trim();
        s.define.confirmed = true;
        break;
      }
      case "set_baseline":
        s.baseline = BaselineModelOutput.parse(body.baseline);
        break;
      case "idea_update": {
        const idea = findIdea();
        Object.assign(idea, EditableIdeaFields.parse(body.fields));
        if (idea.source !== "human") idea.edited_by_user = true;
        break;
      }
      case "idea_star":
        findIdea().starred = !findIdea().starred;
        break;
      case "idea_delete":
        findIdea().deleted = true; // soft delete: kept in the session file
        break;
      case "idea_restore":
        findIdea().deleted = false;
        break;
      case "idea_add":
        s.ideas.push(makeIdea(EditableIdeaFields.parse(body.fields), "human"));
        break;
      default:
        throw new Error(`Unknown action: ${body.action}`);
    }
    saveSession(s);
    return s;
  });
}
