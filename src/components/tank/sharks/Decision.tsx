"use client";
// The decision the results lead with: the panel's pick (picture, name, the version judged), its
// rationale and its main concern, then the choice: crown it, improve it first, or overrule the
// panel and crown another idea with a reason. Crowning, overruling and Undo go through the
// "crown" and "uncrown" session actions.
import { useState } from "react";
import { ArrowDown, ArrowUp, Crown, Repeat2, TriangleAlert, Undo2 } from "lucide-react";
import { sinceLastRound } from "@/lib/tank/rework";
import { mainConcern, judgedVersion } from "@/lib/tank/sharkDecision";
import { ideaById, LENS_MAX, TOTAL_MAX, type PanelState, type TankSession } from "@/lib/tank/types";
import { lensLabel } from "@/lib/tank/panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Score } from "@/components/ui/score";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { SharkBadge } from "@/components/tank/SharkPortrait";
import { tankShark } from "../../../../config/tank/sharks";
import { useTank } from "@/components/tank/TankProvider";

const trimDot = (s: string) => s.trim().replace(/[.\s]+$/, "");

/** "Judged version 1", and a flag when a newer version exists. Shared with the ranking. */
export function VersionNote({ session, panel, ideaId }: { session: TankSession; panel: PanelState; ideaId: string }) {
  const idea = ideaById(session, ideaId);
  if (!idea) return null;
  const v = judgedVersion(idea, panel);
  // The rework loop's scoreboard: this version's total against the one the Sharks judged before it.
  const since = sinceLastRound(idea, panel);
  return (
    <>
      <span>Judged version {v.judged}</span>
      {since && since.delta !== 0 && (
        <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${since.delta > 0 ? "text-cyan" : "text-coral"}`}>
          {since.delta > 0 ? <ArrowUp className="size-3.5" aria-hidden /> : <ArrowDown className="size-3.5" aria-hidden />}
          {since.delta > 0 ? "Up" : "Down"} {Math.abs(since.delta).toFixed(1)} since version {since.version}, which scored {since.was.toFixed(1)}
        </span>
      )}
      {v.reworked && (
        <Badge tone="cyan" className="text-sm whitespace-normal">
          <Repeat2 className="size-3.5 shrink-0" aria-hidden /> Reworked since: now version {v.current}
        </Badge>
      )}
    </>
  );
}

function Concern({ panel, ideaId }: { panel: PanelState; ideaId: string }) {
  const c = mainConcern(panel, ideaId);
  if (!c) return null;
  const split = c.split && (c.split.lens !== c.lens || c.split.low.shark_id !== c.harshest?.shark_id) ? c.split : null;
  return (
    <div className="rounded-lg bg-ocean p-4">
      <p className="flex flex-wrap items-baseline gap-x-2 font-medium text-foam">
        <TriangleAlert className="size-4 shrink-0 self-center text-coral" aria-hidden />
        Main concern: {c.label.toLowerCase()}
        <span className="dt-num text-sm font-normal text-mist">
          {c.average.toFixed(1)} / {LENS_MAX} on average, its weakest lens
        </span>
      </p>
      {c.harshest && (
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
          <SharkBadge id={c.harshest.shark_id} size={48} className="shrink-0 sm:w-48" />
          <p className="text-foam">
            <span className="dt-num text-sm text-mist">
              {c.harshest.score} / {LENS_MAX}.{" "}
            </span>
            &ldquo;{trimDot(c.harshest.why)}.&rdquo;
          </p>
        </div>
      )}
      {split && (
        <p className="mt-3 text-sm text-mist">
          The Sharks also split on {lensLabel(split.lens).toLowerCase()}: {tankShark(split.low.shark_id).name} gave <span className="dt-num">{split.low.score}</span>, {tankShark(split.high.shark_id).name} <span className="dt-num">{split.high.score}</span> ({split.gap} points apart).
        </p>
      )}
    </div>
  );
}

export default function Decision({ session, panel, onImprove }: { session: TankSession; panel: PanelState; onImprove: (ideaId: string) => void }) {
  const { act, busy } = useTank();
  const [choosing, setChoosing] = useState(false);
  const [pickId, setPickId] = useState("");
  const [reason, setReason] = useState("");
  const top = panel.ranking[0];
  const idea = ideaById(session, top.idea_id);
  const sharks = top.ins + top.outs;
  const winner = session.winner;
  const won = winner ? ideaById(session, winner.idea_id) : null;
  const others = panel.ranking.filter((r) => r.idea_id !== top.idea_id);
  const working = busy("crown") || busy("uncrown");
  const isControl = top.idea_id === panel.control_id;
  // "Improve this idea" is always on offer once the scores are in, crowned or not: the crowned idea, or
  // else the panel's pick (or your best idea when the pick is the control, which is never reworked).
  const improveId = winner && winner.idea_id !== panel.control_id ? winner.idea_id : isControl ? (others.find((r) => r.idea_id !== panel.control_id)?.idea_id ?? null) : top.idea_id;
  const improveName = improveId ? ideaById(session, improveId)?.name : null;
  const improveButton = improveId ? (
    <Button variant="secondary" onClick={() => onImprove(improveId)}>
      <Repeat2 aria-hidden /> {improveId === top.idea_id || improveId === winner?.idea_id ? "Improve this idea" : `Improve ${improveName ?? "your best idea"}`}
    </Button>
  ) : null;

  return (
    <Panel tone="solid" className="space-y-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          {idea && <IdeaThumb idea={idea} size={72} className="shrink-0" />}
          <div className="min-w-0">
            <PanelLabel>The panel&apos;s pick</PanelLabel>
            <h2 className="mt-1 flex flex-wrap items-center gap-3 text-3xl">
              {idea?.name ?? "Unknown idea"}
              {isControl && <Badge tone="faded">Control: the most typical obvious idea</Badge>}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mist">
              <VersionNote session={session} panel={panel} ideaId={top.idea_id} />
              <span>
                {top.ins} of {sharks} Sharks in
              </span>
              {top.penalty > 0 && (
                <span className="text-coral">
                  {top.penalty} off for being generic
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <Score value={top.total} max={TOTAL_MAX} size="lg" bar />
          <p className="mt-1 text-sm text-mist">total, after the penalty</p>
        </div>
      </div>

      <p className="max-w-[720px] text-foam">{panel.recommendation.rationale}</p>
      <Concern panel={panel} ideaId={top.idea_id} />

      {winner ? (
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-ocean p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-foam">
            <Crown className="mr-2 inline size-4 text-cyan" aria-hidden />
            {winner.decision === "accepted" ? `You crowned ${won?.name}, the panel's pick.` : `You overruled the panel and crowned ${won?.name}. Your reason: ${winner.reason}`}
          </p>
          <div className="flex flex-wrap gap-3">
            {improveButton}
            <Button variant="ghost" disabled={working} onClick={() => act("uncrown").catch(() => {})}>
              <Undo2 aria-hidden /> Undo
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            {/* While the override form is open, its submit is the one filled button. */}
            <Button variant={choosing ? "secondary" : "primary"} disabled={working} onClick={() => act("crown", { ideaId: top.idea_id }).catch(() => {})}>
              <Crown aria-hidden /> Crown this idea
            </Button>
            {improveButton}
            {others.length > 0 && (
              <Button variant="ghost" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>
                Choose a different one
              </Button>
            )}
          </div>
          {choosing && (
            <form
              className="space-y-4 rounded-xl border border-line bg-ocean p-4"
              onSubmit={(e) => {
                e.preventDefault();
                act("crown", { ideaId: pickId, reason: reason.trim() }).then(() => setChoosing(false)).catch(() => {});
              }}
            >
              <fieldset className="space-y-2">
                <legend className="font-medium text-foam">Which idea are you taking forward instead?</legend>
                {others.map((r) => (
                  <label key={r.idea_id} className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input type="radio" name="override" className="size-5 accent-cyan" value={r.idea_id} checked={pickId === r.idea_id} onChange={() => setPickId(r.idea_id)} />
                    <span className="text-foam">{ideaById(session, r.idea_id)?.name}</span>
                    <span className="dt-num text-sm text-mist">{r.total.toFixed(1)} / {TOTAL_MAX}</span>
                    {r.idea_id === panel.control_id && <Badge tone="faded">Control</Badge>}
                  </label>
                ))}
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor="override-reason">Why are you overruling the panel? (required)</Label>
                <Textarea id="override-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="One sentence the report can quote." />
              </div>
              <Button type="submit" variant="primary" disabled={!pickId || reason.trim().length < 3 || working}>
                Crown my choice
              </Button>
            </form>
          )}
        </div>
      )}
    </Panel>
  );
}
