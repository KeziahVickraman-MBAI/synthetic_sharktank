"use client";
// Stage 6: the Shark panel. Before the run: the ideas going in, the control switch and the
// introduction ("Meet the Sharks", with the Contrarian emerging). After it, the decision first:
// the panel's pick with its main concern, "Crown this idea" or "Improve this idea" (a rework
// dialog for one idea). Then the evidence in one set of tabs (ranking with call-outs, verdicts by
// idea, disagreements). "Judge again" with nothing changed opens a dialog (it replaces verdicts);
// judging a reworked version is one click and reuses the last panel's model and control.
import JudgePicker, { useJudge, type Judge } from "./JudgePicker";
import { useEffect, useState } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { tankShark } from "../../../../config/tank/sharks";
import { stagePath } from "@/lib/tank/flow";
import { panelOptions, panelProgress, readPanel, type PanelOptions } from "@/lib/tank/panel";
import { shortlist, type Idea, type TankSession, type TankStatus } from "@/lib/tank/types";
import { Badge, ModelChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Panel } from "@/components/ui/panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import Judging from "./Judging";
import { staleAfterPanel } from "@/lib/tank/rework";
import Decision from "./Decision";
import ImproveDialog, { RoundResult, StaleBanner } from "./Improve";
import MeetThePanel, { PanelRecord } from "./MeetThePanel";
import SnarksIntro, { metSnarks } from "./SnarksIntro";
import { Callouts, Disagreements, RankedList, VerdictTabs } from "./Results";
import { usePhoneNav } from "../PhoneNav";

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

/** "Judge again": the same settings as the first run, behind a warning, because it replaces the verdicts. */
function JudgeAgainDialog({ open, onOpenChange, session, status, opts, control, setControl, judge, setJudge, onRun }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  session: TankSession;
  status: TankStatus | null;
  opts: PanelOptions;
  control: boolean;
  setControl: (v: boolean) => void;
  judge: Judge;
  setJudge: (j: Judge) => void;
  onRun: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent wide>
        <DialogTitle>Judge again</DialogTitle>
        <DialogDescription>Use it after you rework an idea or change which ideas you kept.</DialogDescription>
        <div className="mt-6 space-y-6">
          <p role="alert" className="flex gap-2 rounded-lg border border-coral/60 bg-coral-soft p-3 text-foam">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-coral" aria-hidden />
            <span>
              This replaces the current verdicts{session.winner ? " and clears the idea you crowned" : ""}.
            </span>
          </p>
          <ControlSwitch on={control} onChange={setControl} opts={opts} />
          <JudgePicker value={judge} onChange={setJudge} status={status} session={session} />
          <div className="flex flex-wrap gap-3">
            <Button variant="danger" onClick={onRun}>
              <RotateCcw aria-hidden /> Replace the verdicts
            </Button>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Keep them
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function SharksScreen() {
  const { session, status, call, busy, refresh } = useTank();
  const [judge, setJudge] = useJudge(session, status);
  const [control, setControl] = useState(true);
  const [againOpen, setAgainOpen] = useState(false);
  const [improveId, setImproveId] = useState<string | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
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
    setAgainOpen(false);
    call("panel", { action: "run", control, force, judge }, { key: RUN_KEY }).catch(() => {});
  };
  // The first time: Snarks introduces himself, and the judging starts from his dialog.
  const bringIn = () => (metSnarks(session.id) ? run(false) : setIntroOpen(true));
  // Phone app: before the first verdicts, the bottom bar's main action brings the Sharks in.
  usePhoneNav(
    "screen",
    opts && judging
      ? { next: { label: "The Sharks are judging…", disabled: true }, hint: null }
      : opts && !panel
        ? { next: { label: "Bring in the Sharks", onClick: bringIn }, hint: `${opts.options.length} option${opts.options.length === 1 ? "" : "s"}, four Sharks, three lenses each.` }
        : null,
  );
  // The rework loop: judge the new version at once with the settings of the panel it improves on
  // (its model when still connected, and the same control), so a round is two clicks.
  const lastJudge: Judge = !panel || panel.demo || !panel.provider ? (panel ? "sample" : judge) : status?.providers.find((p) => p.id === panel.provider)?.live ? panel.provider : judge;
  const judgeNewVersion = () => {
    setImproveId(null);
    setAgainOpen(false);
    window.scrollTo({ top: 0 }); // the Sharks judge at the top of the stage
    call("panel", { action: "run", control: panel ? panel.control_id !== null : control, force: true, judge: lastJudge }, { key: RUN_KEY }).catch(() => {});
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
        <Judging session={session} options={opts.options.filter((i) => i.id !== opts.control?.id)} control={opts.control} done={progress.running ? progress.done : []} recommending={progress.running && progress.recommending} startedAt={progress.running ? progress.started_at : null} />
      ) : !panel ? (
        <>
          <section className="space-y-4">
            <h2 className="text-2xl">The ideas going in</h2>
            <ul className="workspace-stack grid gap-4 md:grid-cols-2">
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
            <Button variant="primary" size="lg" className="phone-app-hide" onClick={bringIn}>
              Bring in the Sharks
            </Button>
            <SnarksIntro sessionId={session.id} open={introOpen} onOpenChange={setIntroOpen} onContinue={() => run(false)} />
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
            <span>Blind: the Sharks saw only each idea&apos;s content.</span>
            {!!panel.sample_sharks?.length && (
              <span className="text-coral">
                {panel.sample_sharks.map((id) => tankShark(id).name).join(", ")}: sample verdict{panel.sample_sharks.length > 1 ? "s" : ""}, because the model&apos;s reply failed the checks or ran out of time.
              </span>
            )}
            {panel.sample_recommendation && !panel.demo && <span className="text-coral">The recommendation was written from the scores, because the model ran out of time.</span>}
            {/* When ideas were reworked since judging, the banner below carries Judge again instead. */}
            {staleAfterPanel(session).length === 0 && (
              <Button variant="ghost" className="sm:ml-auto" onClick={() => setAgainOpen(true)}>
                <RotateCcw aria-hidden /> Judge again
              </Button>
            )}
          </div>
          <StaleBanner session={session} onJudgeAgain={judgeNewVersion} />
          <Decision session={session} panel={panel} onImprove={setImproveId} />
          <RoundResult session={session} onImprove={setImproveId} />
          {/* The evidence behind the decision, in one set of tabs, so the page stays about one screen long. */}
          <details className="border-t border-line pt-4">
          <summary className="min-h-11 cursor-pointer font-medium text-mist-hi">See rankings, judge feedback and disagreements</summary>
          <Tabs defaultValue="ranking" className="min-w-0">
            <TabsList aria-label="The evidence behind the pick" className="max-w-full">
              <TabsTrigger value="ranking">Ranking</TabsTrigger>
              <TabsTrigger value="verdicts">Verdicts by idea</TabsTrigger>
              <TabsTrigger value="disagree">Where they disagree</TabsTrigger>
            </TabsList>
            <TabsContent value="ranking" className="space-y-8">
              <RankedList session={session} panel={panel} onImprove={setImproveId} />
              <Callouts session={session} />
            </TabsContent>
            <TabsContent value="verdicts">
              <VerdictTabs session={session} panel={panel} />
            </TabsContent>
            <TabsContent value="disagree">
              <Disagreements session={session} panel={panel} />
            </TabsContent>
          </Tabs>
          </details>
          <PanelRecord />
          <ImproveDialog session={session} panel={panel} ideaId={improveId} onClose={() => setImproveId(null)} onJudge={judgeNewVersion} />
          <JudgeAgainDialog open={againOpen} onOpenChange={setAgainOpen} session={session} status={status} opts={opts} control={control} setControl={setControl} judge={judge} setJudge={setJudge} onRun={() => run(true)} />
        </>
      )}

      <StageNext label={session.winner ? "Save the plan" : "Choose a winner"} from="sharks" pending={panel && !session.winner ? "Crown an idea above, or decide on the Plan stage." : null} />
    </div>
  );
}
