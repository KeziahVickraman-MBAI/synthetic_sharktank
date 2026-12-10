"use client";
// Stage 6: the Shark panel. Before the run: the ideas going in, the control switch and the
// introduction ("Meet the Sharks", with the Contrarian emerging). After it: the panel's pick, one
// ranked list with totals out of 30, the three call-outs, the biggest disagreements and each
// idea's four verdicts.
import JudgePicker, { useJudge } from "./JudgePicker";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Crown, RotateCcw, Undo2 } from "lucide-react";
import { TANK_SHARKS, tankShark } from "../../../../config/tank/sharks";
import { stagePath } from "@/lib/tank/flow";
import { panelOptions, panelProgress, readPanel, type PanelOptions } from "@/lib/tank/panel";
import { ideaById, shortlist, TOTAL_MAX, type Idea, type PanelState, type TankSession } from "@/lib/tank/types";
import { Badge, ModelChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Score } from "@/components/ui/score";
import { Ping } from "@/components/ui/sonar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { SharkBadge } from "@/components/tank/SharkPortrait";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import MeetThePanel, { PanelRecord } from "./MeetThePanel";
import { Callouts, Disagreements, RankedList, VerdictTabs } from "./Results";

const RUN_KEY = "panel:run";

function safeOptions(session: TankSession, withControl: boolean): PanelOptions | null {
  try {
    return panelOptions(session, withControl);
  } catch {
    return null; // nothing shortlisted yet
  }
}

function ControlSwitch({ on, onChange, opts, disabled }: { on: boolean; onChange: (v: boolean) => void; opts: PanelOptions; disabled?: boolean }) {
  if (!opts.typical) return <p className="text-sm text-mist">There are no baseline ideas in this session, so no control can be added.</p>;
  if (opts.typicalShortlisted) return <p className="text-sm text-mist">{opts.typical.name}, the most typical obvious idea, is already among the ideas you kept, so no separate control is added.</p>;
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-cyan" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block font-medium text-foam">Also judge a control: the most typical obvious idea</span>
        <span className="block text-sm text-mist">
          {opts.typical.name} is the idea closest to the centre of what the models suggest when asked plainly. If your ideas cannot beat it, the Sharks will say so.
        </span>
      </span>
    </label>
  );
}

function Judging({ session, done, recommending, count }: { session: TankSession; done: string[]; recommending: boolean; count: number }) {
  return (
    <Panel tone="solid" role="status" aria-live="polite" className="space-y-6">
      <div>
        <PanelLabel>The Sharks are judging</PanelLabel>
        <p className="mt-2 text-foam">
          {recommending
            ? "All four verdicts are in. Writing the panel's recommendation."
            : `Four Sharks are each scoring ${count || "your"} option${count === 1 ? "" : "s"} on desirability, viability and feasibility. They cannot see each other's scores, or which model wrote which idea.`}
        </p>
        {session.mode !== "demo" && <p className="mt-1 text-sm text-mist">A local model answers one Shark at a time, so this can take a few minutes. You can leave this page open.</p>}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TANK_SHARKS.map((sh) => {
          const ready = done.includes(sh.id);
          return (
            <li key={sh.id} className={`rounded-xl border bg-ocean p-4 ${sh.contrarian ? "border-coral" : "border-line"}`}>
              <SharkBadge id={sh.id} size={48} />
              <p className="mt-3 flex items-center gap-2 text-sm text-mist">
                {ready ? "Verdict in" : (<><Ping className="text-cyan" /> Reading the options</>)}
              </p>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function ShortlistRow({ idea, session, control }: { idea: Idea; session: TankSession; control?: boolean }) {
  return (
    <li className="flex items-start gap-4 rounded-xl border border-line bg-ocean p-4">
      <IdeaThumb idea={idea} size={56} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold text-foam">
          {idea.name}
          {control && <Badge tone="faded">Control: the most typical obvious idea</Badge>}
          <span className="text-sm font-normal text-mist">
            Novelty <NoveltyBadge index={session.novelty?.points[idea.id]?.index} />
          </span>
        </p>
        <p className="mt-1 text-sm text-mist">{idea.pitch}</p>
      </div>
    </li>
  );
}

function Pick({ session, panel }: { session: TankSession; panel: PanelState }) {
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

  return (
    <Panel tone="solid" className="space-y-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <PanelLabel>The panel&apos;s pick</PanelLabel>
          <h2 className="mt-2 flex flex-wrap items-center gap-3 text-3xl">
            {idea?.name ?? "Unknown idea"}
            {top.idea_id === panel.control_id && <Badge tone="faded">Control: the most typical obvious idea</Badge>}
          </h2>
          <p className="mt-3 max-w-[720px] text-foam">{panel.recommendation.rationale}</p>
          <p className="mt-3 text-sm text-mist">
            {top.ins} of {sharks} Sharks are in, {top.outs} out.{" "}
            {top.penalty > 0 ? <span className="text-coral">Snarks, the Contrarian, took {top.penalty} point{top.penalty === 1 ? "" : "s"} off for being close to the obvious answer.</span> : "Snarks, the Contrarian, took nothing off."}
          </p>
        </div>
        <div className="shrink-0">
          <Score value={top.total} max={TOTAL_MAX} size="lg" bar />
          <p className="mt-1 text-xs text-mist">total, after the penalty</p>
        </div>
      </div>

      {winner ? (
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-ocean p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-foam">
            <Crown className="mr-2 inline size-4 text-cyan" aria-hidden />
            {winner.decision === "accepted" ? `You crowned ${won?.name}, the panel's pick.` : `You overruled the panel and crowned ${won?.name}. Your reason: ${winner.reason}`}
          </p>
          <Button variant="ghost" disabled={working} onClick={() => act("uncrown").catch(() => {})}>
            <Undo2 aria-hidden /> Undo
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" disabled={working} onClick={() => act("crown", { ideaId: top.idea_id }).catch(() => {})}>
              <Crown aria-hidden /> Crown this idea
            </Button>
            {others.length > 0 && (
              <Button variant="secondary" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>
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

export default function SharksScreen() {
  const { session, status, call, busy, refresh } = useTank();
  const [judge, setJudge] = useJudge(session, status);
  const [control, setControl] = useState(true);
  const [confirmAgain, setConfirmAgain] = useState(false);
  // Panels stored before the move to three lenses are ranked again on the three (panel.ts).
  const panel = readPanel(session);
  const progress = panelProgress(session);
  const sending = busy(RUN_KEY);
  // No panel yet and the server says a run is under way: the page was reloaded while the Sharks were judging.
  const judging = sending || (progress.running && !panel);
  const opts = safeOptions(session, control);

  // While the Sharks are judging, re-read the session so each verdict shows as it comes in.
  useEffect(() => {
    if (!judging) return;
    const t = setInterval(() => refresh().catch(() => {}), 1200);
    return () => clearInterval(t);
  }, [judging, refresh]);

  const run = (force: boolean) => {
    setConfirmAgain(false);
    call("panel", { action: "run", control, force, judge }, { key: RUN_KEY }).catch(() => {});
  };

  return (
    <div className="space-y-8">
      <StageHeader stage="sharks" />

      {!opts ? (
        <Panel tone="solid">
          <p className="text-foam">Keep at least one idea before bringing in the Sharks.</p>
          <p className="mt-2 text-sm text-mist">
            Keep ideas on the <Link className="dt-link" href={stagePath(session.id, "generate")}>Ideas</Link> stage.
          </p>
        </Panel>
      ) : judging ? (
        <Judging session={session} done={progress.running ? progress.done : []} recommending={progress.running && progress.recommending} count={progress.running ? progress.option_count : opts.options.length} />
      ) : !panel ? (
        <>
          <section className="space-y-4">
            <h2 className="text-2xl">The ideas going in</h2>
            <ul className="grid gap-4 md:grid-cols-2">
              {shortlist(session).map((idea) => (
                <ShortlistRow key={idea.id} idea={idea} session={session} />
              ))}
              {opts.control && <ShortlistRow idea={opts.control} session={session} control />}
            </ul>
            <ControlSwitch on={control} onChange={setControl} opts={opts} />
          </section>
          <JudgePicker value={judge} onChange={setJudge} status={status} session={session} />
          {/* The decision comes before the background on the Sharks, which follows for anyone who wants it. */}
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="primary" size="lg" onClick={() => run(false)}>
              Bring in the Sharks
            </Button>
            <p className="text-sm text-mist">
              {opts.options.length} option{opts.options.length === 1 ? "" : "s"}, four Sharks, three lenses each.
            </p>
          </div>
          <MeetThePanel />
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm text-mist">
            {panel.demo || !panel.provider ? <Badge tone="outline">Sample verdicts: scripted, not written by a model</Badge> : (<><span>Judged by</span><ModelChip provider={panel.provider} model={panel.model} /><span className="dt-num">{panel.model}</span></>)}
            <span>Blind: the Sharks saw each idea&apos;s content only, never which model or which set it came from.</span>
            {!!panel.sample_sharks?.length && (
              <span className="text-coral">
                {panel.sample_sharks.map((id) => tankShark(id).name).join(", ")}: sample verdict{panel.sample_sharks.length > 1 ? "s" : ""}, because the model&apos;s reply failed the checks twice.
              </span>
            )}
          </div>
          <Pick session={session} panel={panel} />
          {/* The rest of the results in tabs, so the page stays about one screen long. */}
          <Tabs defaultValue="ranking">
            <TabsList aria-label="The panel's results">
              <TabsTrigger value="ranking">Ranking</TabsTrigger>
              <TabsTrigger value="verdicts">Verdicts by idea</TabsTrigger>
              <TabsTrigger value="disagree">Where they disagree</TabsTrigger>
              <TabsTrigger value="again">Judge again</TabsTrigger>
            </TabsList>
            <TabsContent value="ranking" className="space-y-8">
              <RankedList session={session} panel={panel} />
              <Callouts session={session} />
            </TabsContent>
            <TabsContent value="verdicts">
              <VerdictTabs session={session} panel={panel} />
            </TabsContent>
            <TabsContent value="disagree">
              <Disagreements session={session} panel={panel} />
            </TabsContent>
            <TabsContent value="again" className="space-y-6">
              <section className="space-y-4 rounded-xl border border-line bg-navy p-6">
                <h2 className="text-2xl">Judge again</h2>
                <p className="text-sm text-mist">
                  Running the panel again replaces the current verdicts{session.winner ? " and clears the idea you crowned" : ""}. Use it after you change which ideas you kept.
                </p>
                <ControlSwitch on={control} onChange={setControl} opts={opts} />
                <JudgePicker value={judge} onChange={setJudge} status={status} session={session} />
                {confirmAgain ? (
                  <div className="flex flex-wrap gap-3">
                    <Button variant="danger" onClick={() => run(true)}>
                      Replace the verdicts
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirmAgain(false)}>
                      Keep them
                    </Button>
                  </div>
                ) : (
                  <Button variant="secondary" onClick={() => setConfirmAgain(true)}>
                    <RotateCcw aria-hidden /> Judge again
                  </Button>
                )}
              </section>
              <PanelRecord />
            </TabsContent>
          </Tabs>
        </>
      )}

      <StageNext from="sharks" pending={panel && !session.winner ? "Crown an idea above, or decide on the Plan stage." : null} />
    </div>
  );
}
