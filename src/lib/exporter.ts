// Session export, shared by the browser (Export buttons) and the /api/export route.
import { results } from "./flow";
import type { Session } from "./schemas";
import { SHARKS } from "../../config/sharks";
import { RUBRIC } from "../../config/rubric";

export const ranking = (s: Session) => results(s).map((r, i) => ({ rank: i + 1, idea: r.idea.name, ...r.groups, total: r.total }));

export function sessionJSON(s: Session, aiCalls?: unknown[]) {
  return JSON.stringify({ exported_at: new Date().toISOString(), session: s, ranking: ranking(s), ...(aiCalls ? { ai_calls: aiCalls } : {}) }, null, 2);
}

const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** One row per score: idea × shark × criterion. */
export function scoresCSV(s: Session) {
  const head = ["session_id", "condition", "kind", "source", "idea", "idea_origin", "shark", "criterion", "group", "score", "recommended", "chosen"];
  const rows = (s.panel?.evaluations ?? []).flatMap((e) => {
    const idea = s.ideas.find((i) => i.id === e.idea_id);
    return RUBRIC.map((c) => [
      s.id, s.condition, s.kind, s.source, idea?.name, idea?.origin,
      SHARKS.find((x) => x.id === e.shark_id)?.name, c.id, c.group, e.scores[c.id],
      s.panel!.recommendation.idea_id === e.idea_id, s.gate3?.chosen_id === e.idea_id,
    ]);
  });
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n");
}

/** Browser only: save text as a file. */
export function download(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
