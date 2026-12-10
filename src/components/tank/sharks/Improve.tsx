"use client";
// Improving an idea instead of choosing it: the rework loop after the verdicts, two clicks a round.
//   "Improve this idea" (on the panel's pick or a ranking row) opens a dialog with that idea's
//   feedback and the Sharks' suggestions to tick; "Rework and judge version n" makes the next
//   version and has the Sharks judge it straight away (same model, same control, each Shark starting
//   from its last scores), without leaving this screen.
//   The results then lead with the round's outcome ("Version 2 scored 20.2, up 1.8 on version 1")
//   and "Improve it again".
// A version made elsewhere (on Prototype, or "Rework only") shows a banner whose main button judges
// it at once. Checking the new 3D model on Prototype is offered, never required: the Sharks judge
// the idea's content.
import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, CircleCheck, Repeat2, RotateCcw } from "lucide-react";
import { ideaPath } from "@/lib/tank/flow";
import { latestRound, sharkFeedback, staleAfterPanel, versionAt, versionOf } from "@/lib/tank/rework";
import { ideaById, TOTAL_MAX, type Idea, type PanelState, type TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { ReworkBox, VersionTrail } from "../rework/Rework";

const names = (ideas: Idea[]) => ideas.map((i) => `“${i.name}”`).join(", ");

/** Above the results when an idea has changed since the Sharks judged it: judge it now, in one click. */
export function StaleBanner({ session, onJudgeAgain }: { session: TankSession; onJudgeAgain: () => void }) {
  const stale = staleAfterPanel(session);
  if (!stale.length) return null;
  const one = stale.length === 1 ? stale[0] : null;
  return (
    <Panel tone="solid" role="status" className="flex flex-wrap items-center gap-4 border-cyan/50">
      <Repeat2 className="size-6 shrink-0 text-cyan" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-foam">
          {one ? `${one.name} is now version ${versionOf(one)}, and the Sharks have not judged it yet.` : `${names(stale)} have new versions the Sharks have not judged yet.`}
        </p>
        <p className="mt-1 text-sm text-mist">
          The verdicts below are for the earlier version. Judge now to see whether the score went up: same model as last time, each Shark starting from its last scores.
          {session.winner ? " This clears the idea you crowned." : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={onJudgeAgain}>
          <RotateCcw aria-hidden /> {one ? `Judge version ${versionOf(one)} now` : "Judge the new versions now"}
        </Button>
        {one && (
          <Button asChild variant="ghost">
            <Link href={ideaPath(session.id, "studio", one.id)}>
              See it on Prototype first <ArrowRight aria-hidden />
            </Link>
          </Button>
        )}
      </div>
    </Panel>
  );
}

/** First thing in the results after a round: how the new version did, and "Improve it again". */
export function RoundResult({ session, onImprove }: { session: TankSession; onImprove: (ideaId: string) => void }) {
  const r = latestRound(session);
  if (!r) return null;
  const up = r.delta > 0;
  const Icon = up ? ArrowUp : r.delta < 0 ? ArrowDown : Repeat2;
  return (
    <Panel tone="solid" role="status" className={`flex flex-wrap items-center gap-4 ${up ? "border-cyan/50" : r.delta < 0 ? "border-coral/60" : ""}`}>
      <Icon className={`size-6 shrink-0 ${up ? "text-cyan" : r.delta < 0 ? "text-coral" : "text-mist"}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-foam">
          {r.idea.name}, version {r.version}, scored <span className="tabular-nums">{r.now.toFixed(1)}</span> of {TOTAL_MAX}:{" "}
          {up ? `up ${r.delta.toFixed(1)}` : r.delta < 0 ? `down ${Math.abs(r.delta).toFixed(1)}` : "no change"} on version {r.from} (<span className="tabular-nums">{r.was.toFixed(1)}</span>).
        </p>
        <p className="mt-1 text-sm text-mist">
          {up
            ? "Keep going: each round the Sharks suggest the next change."
            : "This round did not pay off. Try other suggestions, or go back to the earlier version under Your choices on the Ideas stage."}
        </p>
      </div>
      <Button variant={up ? "primary" : "secondary"} onClick={() => onImprove(r.idea.id)}>
        <Repeat2 aria-hidden /> Improve it again
      </Button>
    </Panel>
  );
}

/** After "Rework only": the next step is to judge the new version (checking it on Prototype is optional). */
function Reworked({ session, ideaId, onJudge }: { session: TankSession; ideaId: string; onJudge?: () => void }) {
  const idea = ideaById(session, ideaId);
  if (!idea) return null;
  const n = versionOf(idea);
  return (
    <div className="space-y-4">
      <div role="status" className="rounded-xl bg-ocean p-4">
        <p className="flex items-center gap-2 font-medium text-foam">
          <CircleCheck className="size-5 shrink-0 text-cyan" aria-hidden />
          Version {n} is ready: {idea.name}
        </p>
        {idea.change && <p className="mt-2 text-mist-hi">{idea.change}</p>}
        <p className="mt-2 text-sm text-mist">The Sharks judged an earlier version. Judge this one to see whether the score went up.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onJudge && (
          <Button variant="primary" onClick={onJudge}>
            <RotateCcw aria-hidden /> Judge version {n} now
          </Button>
        )}
        <Button asChild variant="ghost">
          <Link href={ideaPath(session.id, "studio", idea.id)}>
            See it on Prototype first <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}

function ImproveBody({ session, panel, ideaId, onJudge }: { session: TankSession; panel: PanelState; ideaId: string; onJudge?: () => void }) {
  const [done, setDone] = useState(false);
  const idea = ideaById(session, ideaId);
  if (!idea) return null;
  const judged = versionAt(idea, panel.created_at);
  const feedback = sharkFeedback(session, idea);
  return (
    <>
      <div className="flex items-center gap-4">
        <IdeaThumb idea={idea} size={56} />
        <div className="min-w-0">
          <DialogTitle>Improve {idea.name}</DialogTitle>
          <DialogDescription className="mt-1">Pick which of the Sharks&rsquo; suggestions version {judged + 1} should take, then have it judged.</DialogDescription>
        </div>
      </div>
      <div className="mt-6 space-y-6">
        {feedback && !done ? (
          <ReworkBox idea={idea} from="sharks" feedback={feedback} intro="What the four Sharks said about this version:" onDone={() => setDone(true)} thenJudge={onJudge} />
        ) : (
          <Reworked session={session} ideaId={idea.id} onJudge={onJudge} />
        )}
        <VersionTrail session={session} idea={idea} focus="sharks" />
      </div>
    </>
  );
}

/** The rework form for one idea, in a dialog. Closed while `ideaId` is null. `onJudge` closes it and judges again. */
export default function ImproveDialog({ session, panel, ideaId, onClose, onJudge }: { session: TankSession; panel: PanelState; ideaId: string | null; onClose: () => void; onJudge?: () => void }) {
  return (
    <Dialog open={!!ideaId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent wide>{ideaId && <ImproveBody key={ideaId} session={session} panel={panel} ideaId={ideaId} onJudge={onJudge} />}</DialogContent>
    </Dialog>
  );
}
