"use client";
// Improving an idea instead of choosing it: the rework loop after the verdicts, one idea at a time.
// "Improve" (on the panel's pick or a ranking row) opens a dialog with that idea's feedback from
// the Sharks (weakest lens, the harshest Shark, the Contrarian, open questions) and one button that
// turns it into the next version. The new version goes back to Prototype (new model, new design
// scores) and then in front of the Sharks again, so every round is measured.
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, Repeat2, RotateCcw } from "lucide-react";
import { ideaPath } from "@/lib/tank/flow";
import { sharkFeedback, staleAfterPanel, versionAt, versionOf } from "@/lib/tank/rework";
import { ideaById, type PanelState, type TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { ReworkBox, VersionTrail } from "../rework/Rework";

/** Above the results when an idea has changed since the Sharks judged it. */
export function StaleBanner({ session, onJudgeAgain }: { session: TankSession; onJudgeAgain: () => void }) {
  const stale = staleAfterPanel(session);
  if (!stale.length) return null;
  return (
    <Panel tone="solid" role="status" className="flex flex-wrap items-center gap-4 border-cyan/50">
      <Repeat2 className="size-6 shrink-0 text-cyan" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-foam">
          {stale.map((i) => `“${i.name}”`).join(", ")} {stale.length === 1 ? "has" : "have"} been reworked since the Sharks judged {stale.length === 1 ? "it" : "them"}.
        </p>
        <p className="mt-1 text-sm text-mist">The verdicts below are for the earlier version. Check the new version on Prototype, then judge again to see whether the rework paid off.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {stale.map((i) => (
          <Button key={i.id} asChild variant="secondary">
            <Link href={ideaPath(session.id, "studio", i.id)}>
              {stale.length === 1 ? `See version ${versionOf(i)} on Prototype` : `${i.name}, version ${versionOf(i)}`} <ArrowRight aria-hidden />
            </Link>
          </Button>
        ))}
        <Button variant="secondary" onClick={onJudgeAgain}>
          <RotateCcw aria-hidden /> Judge again
        </Button>
      </div>
    </Panel>
  );
}

/** What to do once the idea has a newer version than the Sharks saw: check it on Prototype, then judge again. */
function Reworked({ session, ideaId, justNow }: { session: TankSession; ideaId: string; justNow: boolean }) {
  const idea = ideaById(session, ideaId);
  if (!idea) return null;
  const n = versionOf(idea);
  return (
    <div className="space-y-4">
      <div role="status" className="rounded-xl bg-ocean p-4">
        <p className="flex items-center gap-2 font-medium text-foam">
          <CircleCheck className="size-5 shrink-0 text-cyan" aria-hidden />
          {justNow ? `Version ${n} is ready: ${idea.name}` : `This idea is now version ${n}: ${idea.name}`}
        </p>
        {idea.change && <p className="mt-2 text-mist-hi">{idea.change}</p>}
        <p className="mt-2 text-sm text-mist">The Sharks judged an earlier version. Check the new 3D model and its design scores on Prototype, then judge again: the new verdicts replace these.</p>
      </div>
      <Button asChild variant="primary">
        <Link href={ideaPath(session.id, "studio", idea.id)}>
          See version {n} on Prototype <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  );
}

function ImproveBody({ session, panel, ideaId }: { session: TankSession; panel: PanelState; ideaId: string }) {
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
          <DialogDescription className="mt-1">
            Turn the Sharks&rsquo; verdicts on version {judged} into the next version. It goes back to Prototype for a new 3D model, then to the Sharks again.
          </DialogDescription>
        </div>
      </div>
      <div className="mt-6 space-y-6">
        {feedback && !done ? (
          <ReworkBox idea={idea} from="sharks" feedback={feedback} intro="What the four Sharks said about this version:" onDone={() => setDone(true)} />
        ) : (
          <Reworked session={session} ideaId={idea.id} justNow={done} />
        )}
        <VersionTrail session={session} idea={idea} focus="sharks" />
      </div>
    </>
  );
}

/** The rework form for one idea, in a dialog. Closed while `ideaId` is null. */
export default function ImproveDialog({ session, panel, ideaId, onClose }: { session: TankSession; panel: PanelState; ideaId: string | null; onClose: () => void }) {
  return (
    <Dialog open={!!ideaId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent wide>{ideaId && <ImproveBody key={ideaId} session={session} panel={panel} ideaId={ideaId} />}</DialogContent>
    </Dialog>
  );
}
