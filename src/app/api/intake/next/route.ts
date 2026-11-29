// Records the answer to the pending question (if any), then asks the model
// for the next adaptive question, or marks the intake finished.
// M3 story probing: the model may follow up on a vague answer with a probe.
// Probes have their own budget (max_probes) and do not count as main questions.
import type { NextRequest } from "next/server";
import { getSession, saveSession } from "@/lib/store";
import { callClaude, moduleRule } from "@/lib/llm";
import { handle } from "@/lib/api";
import { IntakeQuestionOutput } from "@/lib/schemas";
import { intakeConfig, transcriptText } from "@/lib/format";
import { isActive } from "@/lib/diamond";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id, answer } = (await req.json()) as { id: string; answer?: string | null };
    const s = getSession(id);
    const cfg = intakeConfig();
    const { min_questions, max_adaptive_questions, max_probes } = cfg.settings;
    const probing = isActive(s, "story_probing");

    if (s.intake.pending_question) {
      const a = typeof answer === "string" && answer.trim() ? answer.trim() : null;
      s.intake.turns.push({ q: s.intake.pending_question, answer: a });
      s.intake.pending_question = null;
    }

    const probesUsed = s.intake.turns.filter((t) => t.q.is_probe).length;
    const asked = s.intake.turns.length - probesUsed; // main questions only
    const lastWasProbe = s.intake.turns.at(-1)?.q.is_probe ?? false;

    if (asked >= max_adaptive_questions) {
      s.intake.finished = true;
    } else if (!s.intake.finished) {
      const q = await callClaude({
        session: s,
        stage: "intake",
        phase: "discover",
        promptId: s.path === "A" ? "intake_next_pathA" : "intake_next_pathB",
        effort: "low",
        schema: IntakeQuestionOutput,
        vars: {
          topics: cfg[s.path].topics.map((t) => `- ${t}`).join("\n"),
          transcript: transcriptText(s.intake.turns),
          questions_asked: String(asked),
          min_questions: String(min_questions),
          max_questions: String(max_adaptive_questions),
          probing_rule: moduleRule(s, "story_probing"),
          probes_left: String(probing ? Math.max(0, max_probes - probesUsed) : 0),
        },
        check: (d) => {
          if (d.done && asked < min_questions)
            return `done=true is not allowed yet: only ${asked} of at least ${min_questions} questions asked`;
          if (!d.done && !d.question.trim()) return "question is empty";
          if (!d.done && d.input_type !== "text" && d.options.length < 2)
            return "choice questions need at least 2 options";
          if (d.is_probe && !probing) return "is_probe must be false: probing is switched off";
          if (d.is_probe && probesUsed >= max_probes) return "is_probe must be false: no probes left";
          if (d.is_probe && lastWasProbe) return "is_probe must be false: do not probe a probe; move to a new topic";
          return null;
        },
      });
      if (q.done) s.intake.finished = true;
      else s.intake.pending_question = { ...q, probe_reason: q.is_probe ? q.probe_reason : "" };
    }

    saveSession(s);
    return s;
  });
}
