"use client";
// RECOMMENDATION: the final choice, the debrief note (Wizard-of-Oz), and export.
// After it: Gate 4a (needs) -> sweep -> Gate 4b (Skill Map) -> Gate 5 (export preview).
import { useState } from "react";
import Link from "next/link";
import { needsDebrief, results } from "@/lib/flow";
import { api } from "@/lib/client";
import { MessageCircleQuestion, PackageOpen, Search } from "lucide-react";
import IdeaCard from "../IdeaCard";
import Scorecard from "../Scorecard";
import { SHARKS } from "../../../config/sharks";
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
        {error && <p className="text-sm text-weak mt-3">{error}</p>}
      </>
    );
  if (view === "map" && sweep)
    return (
      <>
        <SkillMap sweep={sweep} decisions={decisions} setDecisions={setDecisions} busy={busy} onConfirm={confirmMap} onBack={() => setView("needs")} />
        {error && <p className="text-sm text-weak mt-3">{error}</p>}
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
  const questions = SHARKS.map((sh) => session.panel!.evaluations.find((e) => e.idea_id === chosen.id && e.shark_id === sh.id)?.question).filter(Boolean);

  return (
    <div className="space-y-10">
      {/* 1. Decision + total score */}
      <section className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-end">
        <div className="space-y-3">
          <p className="label">Your decision</p>
          <h2 className="heading text-[2rem] sm:text-5xl">Start with {chosen.name}</h2>
          <p className="prose-width text-[17px] text-slate">
            {g.decision === "accepted" ? "You accepted the Shark Panel's pick." : `You overruled the Panel, which preferred ${rec.name}.`}
          </p>
        </div>
        {r && (
          <div className="lg:text-right">
            <p className="label">Panel score</p>
            <p className="num leading-none">
              <span className="text-3xl font-semibold">{r.total.toFixed(1)}</span>
              <span className="text-2xl text-slate"> / 45</span>
            </p>
            <p className="num mt-1 text-lg text-slate">
              D {r.groups.Desirability.toFixed(1)} · V {r.groups.Viability.toFixed(1)} · F {r.groups.Feasibility.toFixed(1)}
            </p>
          </div>
        )}
      </section>



      {/* 3. Idea card + 4. rationale and main risk */}
      <section className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <IdeaCard idea={chosen} />
        <div className="space-y-6">
          {g.decision === "override" ? (
            <div className="space-y-2">
              <h3 className="heading text-2xl">Why you chose it</h3>
              <p className="prose-width text-[17px] leading-relaxed">{g.reason}</p>
              <p className="prose-width text-[15px] leading-relaxed text-slate">
                The Panel&apos;s view on {rec.name}: {session.panel!.recommendation.rationale}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <h3 className="heading text-2xl">Why this one</h3>
              <p className="prose-width text-[17px] leading-relaxed">{session.panel!.recommendation.rationale}</p>
            </div>
          )}
          {questions.length > 0 && (
            <div className="space-y-2">
              <h3 className="heading text-2xl">Main risks to resolve first</h3>
              <ul className="prose-width space-y-2">
                {questions.map((q) => (
                  <li key={q} className="flex gap-2 border-l-4 border-ink pl-3">
                    <MessageCircleQuestion className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <details className="border-t border-rule pt-5">
        <summary className="font-medium">Review the full panel scorecard</summary>
        <div className="mt-4"><Scorecard session={session} ideaId={chosen.id} /></div>
      </details>

      {needsDebrief(session) && (
        <aside role="note" className="prose-width space-y-1 border-l-4 border-action bg-sheet p-4 text-[15px]">
          <p className="font-semibold">Debrief</p>
          <p>
            Thank you for taking part. In this test session, some of the outputs you saw (the product ideas and/or the Shark Panel&apos;s scores
            and verdicts) were written by a member of our team, not generated by AI. This &ldquo;Wizard of Oz&rdquo; method lets us test the design
            before the AI is fully built. Please don&apos;t tell other participants until testing is finished.
          </p>
        </aside>
      )}

      {/* 5. Actions */}
      <section className="space-y-3 border-t border-rule pt-6">
        <h3 className="heading text-2xl">Take your pitch forward</h3>
        <p className="text-sm text-slate max-w-xl">Export a build brief as a Claude skill, or optionally find helper skills for the next stage. Session data and scores are available below.</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" disabled={busy} onClick={swept ? onExportSwept : onExportWithout}>
            <PackageOpen className="h-4 w-4" aria-hidden />
            Export your build brief
          </button>
          <button className="btn" disabled={busy} onClick={onFind}>
            <Search className="h-4 w-4" aria-hidden />
            Find helper skills
          </button>
        </div>
        {swept && <p className="label">Your confirmed skill map will be included.</p>}
        <div className="flex flex-wrap gap-x-6">
          <button className="link" onClick={() => download(`${session.id}.json`, sessionJSON(session), "application/json")}>
            Download session (JSON)
          </button>
          <button className="link" onClick={() => download(`${session.id}_scores.csv`, scoresCSV(session), "text/csv")}>
            Download scores (CSV)
          </button>
          <Link className="link" href="/">
            Start a new session
          </Link>
        </div>
        {error && <p className="text-sm text-weak">{error}</p>}
      </section>
      {exportModal}
    </div>
  );
}
