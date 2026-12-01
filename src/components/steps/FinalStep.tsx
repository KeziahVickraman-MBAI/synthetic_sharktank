"use client";
// RECOMMENDATION: the final choice, the debrief note (Wizard-of-Oz), and export.
// After it: Gate 4a (needs) -> sweep -> Gate 4b (Skill Map) -> Gate 5 (export preview).
import { useState } from "react";
import Link from "next/link";
import { needsDebrief, results } from "@/lib/flow";
import { api } from "@/lib/client";
import IdeaCard from "../IdeaCard";
import { download, scoresCSV, sessionJSON } from "@/lib/exporter";
import { deriveNeeds } from "@/lib/skills/needs";
import { INDEX, INDEX_VERSION } from "@/lib/skills/catalog";
import { isGap, rankNeed, SHOW_TOP } from "@/lib/skills/rank";
import type { Candidate, Need, NeedDecision, SkillEntry, SweepBlock, SweepMode } from "@/lib/skills/types";
import NeedsReview from "../skills/NeedsReview";
import SkillMap from "../skills/SkillMap";
import ExportModal from "../skills/ExportModal";
import { patch, type StepProps } from "./common";

type View = "rec" | "needs" | "map";

/** Rank every need against a pool of skills (cached index or live results). Deterministic, no AI. */
function sweepResults(needs: Need[], pool: SkillEntry[]) {
  const candidates: Record<string, Candidate[]> = {};
  for (const n of needs) candidates[n.id] = rankNeed(n, pool);
  const results = needs.map((n) => ({ need_id: n.id, candidates: candidates[n.id].slice(0, SHOW_TOP).map((c) => c.name), gap: isGap(candidates[n.id]) }));
  return { candidates, results };
}

export default function FinalStep({ session, onUpdate }: StepProps) {
  const [view, setView] = useState<View>("rec");
  const [exportOpen, setExportOpen] = useState<null | { swept: boolean }>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [decisions, setDecisions] = useState<Record<string, NeedDecision>>(() =>
    Object.fromEntries((session.sweep?.decisions ?? []).map((d) => [d.need_id, d])),
  );
  const sweep = session.sweep;
  const swept = !!sweep?.confirmed_at && sweep.mode !== "skipped";

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // "Find helper skills": derive the needs once, then show Gate 4a.
  const openNeeds = () =>
    run(async () => {
      if (!sweep || sweep.needs.length === 0) {
        const needs = deriveNeeds(session);
        onUpdate(
          await patch(session, {
            action: "sweep_open",
            index_version: INDEX_VERSION,
            needs,
            needs_generated: needs.map(({ id, stage, name, source }) => ({ id, stage, name, source })),
          }),
        );
      }
      setView("needs");
    });

  const search = (needs: Need[], edits: SweepBlock["needs_edits"], live: boolean) =>
    run(async () => {
      let mode: SweepMode = "cached";
      let pool: SkillEntry[] = INDEX;
      if (live) {
        const r = await api<{ ok: boolean; entries?: SkillEntry[] }>("/api/skills/sweep", "POST", { needs }).catch(() => ({ ok: false }) as { ok: boolean; entries?: SkillEntry[] });
        if (r.ok && r.entries) {
          mode = "live";
          pool = r.entries;
        } else mode = "live_fallback";
      }
      const { candidates, results } = sweepResults(needs, pool);
      onUpdate(await patch(session, { action: "sweep_run", mode, index_version: INDEX_VERSION, needs, needs_edits: edits, results, candidates }));
      setView("map");
    });

  const confirmMap = () =>
    run(async () => {
      const list = (sweep?.needs ?? []).map((n) => decisions[n.id]).filter(Boolean);
      onUpdate(await patch(session, { action: "sweep_confirm", decisions: list }));
      setView("rec");
      setExportOpen({ swept: true });
    });

  const exportWithout = () =>
    run(async () => {
      onUpdate(await patch(session, { action: "sweep_skip", index_version: INDEX_VERSION }));
      setExportOpen({ swept: false });
    });

  if (view === "needs" && sweep)
    return (
      <>
        <NeedsReview initial={sweep.needs} initialEdits={sweep.needs_edits} busy={busy} onSearch={search} onBack={() => setView("rec")} />
        {error && <p className="text-sm text-far mt-3">{error}</p>}
      </>
    );
  if (view === "map" && sweep)
    return (
      <>
        <SkillMap sweep={sweep} decisions={decisions} setDecisions={setDecisions} busy={busy} onConfirm={confirmMap} onBack={() => setView("needs")} />
        {error && <p className="text-sm text-far mt-3">{error}</p>}
      </>
    );

  return <Recommendation session={session} busy={busy} error={error} swept={swept} onFind={openNeeds} onExportWithout={exportWithout} onExportSwept={() => setExportOpen({ swept: true })} exportModal={
    exportOpen && (
      <ExportModal
        session={session}
        swept={exportOpen.swept}
        onClose={() => setExportOpen(null)}
        onLogged={(e) => patch(session, { action: "export_log", export: e }).then(onUpdate).catch(() => {})}
      />
    )
  } />;
}

function Recommendation({
  session,
  busy,
  error,
  swept,
  onFind,
  onExportWithout,
  onExportSwept,
  exportModal,
}: {
  session: StepProps["session"];
  busy: boolean;
  error: string;
  swept: boolean;
  onFind: () => void;
  onExportWithout: () => void;
  onExportSwept: () => void;
  exportModal: React.ReactNode;
}) {
  const g = session.gate3!;
  const chosen = session.ideas.find((i) => i.id === g.chosen_id)!;
  const rec = session.ideas.find((i) => i.id === session.panel!.recommendation.idea_id)!;
  const r = results(session).find((x) => x.idea.id === chosen.id);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="kicker">Recommendation</div>
        <h2 className="display text-5xl mt-1">
          Focus on <span className="text-gold">{chosen.name}</span> first
        </h2>
        <p className="text-sm text-muted mt-2">
          {g.decision === "accepted"
            ? "You accepted the Shark Panel's recommendation."
            : `You chose this over the panel's pick (${rec.name}). Your reason: “${g.reason}”`}
          {r && ` Panel score: ${r.total.toFixed(1)} / 45.`}
        </p>
      </div>
      <IdeaCard idea={chosen} />
      {g.decision === "accepted" && <p className="leading-relaxed text-ink/90">{session.panel!.recommendation.rationale}</p>}

      {needsDebrief(session) && (
        <div role="note" className="rounded-xl border border-gold/50 bg-gold/10 p-5 text-sm text-gold-soft space-y-2">
          <div className="kicker">Debrief</div>
          <p>
            Thank you for taking part. In this test session, some of the outputs you saw (the product ideas and/or the Shark Panel&apos;s
            scores and verdicts) were written by a member of our team, not generated by AI. This &ldquo;Wizard of Oz&rdquo; method lets us test the
            design before the AI is fully built. Please don&apos;t tell other participants until testing is finished.
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={() => download(`${session.id}.json`, sessionJSON(session), "application/json")}>
          ⤓ Export session (JSON)
        </button>
        <button className="btn" onClick={() => download(`${session.id}_scores.csv`, scoresCSV(session), "text/csv")}>
          ⤓ Export scores (CSV)
        </button>
        <button className="btn-primary" disabled={busy} onClick={onFind}>
          Find helper skills →
        </button>
        {swept && (
          <button className="btn" disabled={busy} onClick={onExportSwept}>
            Export with skill map
          </button>
        )}
        <button className="btn" disabled={busy} onClick={onExportWithout}>
          Export without helper skills
        </button>
        <Link className="btn-primary" href="/">
          Start a new session
        </Link>
      </div>

      {error && <p className="text-sm text-far">{error}</p>}
      {exportModal}
    </div>
  );
}
