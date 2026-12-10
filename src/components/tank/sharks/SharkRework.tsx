"use client";
// Stage 5: the rework loop after the verdicts. Each idea the Sharks judged gets its feedback in
// points (weakest lens, the harshest Shark, the Contrarian, open questions) and one button that
// turns it into the next version. A reworked idea goes back to Prototype (new model, new design
// scores) and then in front of the Sharks again, so every round is measured.
import Link from "next/link";
import { ArrowRight, Repeat2, RotateCcw } from "lucide-react";
import { stagePath } from "@/lib/tank/flow";
import { reworkedSince, sharkFeedback, staleAfterPanel } from "@/lib/tank/rework";
import { ideaById, TOTAL_MAX, type PanelState, type TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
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
        <Button asChild variant="secondary">
          <Link href={stagePath(session.id, "studio")}>
            See it on Prototype <ArrowRight aria-hidden />
          </Link>
        </Button>
        <Button variant="primary" onClick={onJudgeAgain}>
          <RotateCcw aria-hidden /> Judge again
        </Button>
      </div>
    </Panel>
  );
}

export default function SharkRework({ session, panel }: { session: TankSession; panel: PanelState }) {
  const judged = panel.ranking.filter((r) => r.idea_id !== panel.control_id);
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl">Rework with the Sharks&rsquo; feedback</h2>
        <p className="mt-1 max-w-3xl text-sm text-mist">
          A verdict is a starting point, not an ending. Turn what the Sharks said into each idea&rsquo;s next version, check the new 3D model and its design scores on Prototype, then judge again. Every round is kept in the trail, so you can see what moved the scores.
        </p>
      </div>
      <ul className="grid gap-6 lg:grid-cols-2">
        {judged.map((r) => {
          const idea = ideaById(session, r.idea_id);
          if (!idea) return null;
          const changed = reworkedSince(idea, panel.created_at);
          return (
            <li key={r.idea_id} className="space-y-4 rounded-xl border border-line bg-navy p-5">
              <div className="flex items-center gap-3">
                <IdeaThumb idea={idea} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foam">{idea.name}</p>
                  <p className="text-sm text-mist">
                    {changed ? "Reworked since the verdicts" : (
                      <>
                        Judged <span className="dt-num text-foam">{r.total}</span>/{TOTAL_MAX}, {r.ins} in, {r.outs} out
                      </>
                    )}
                  </p>
                </div>
              </div>
              {changed ? (
                <p className="text-sm text-mist-hi">
                  This is version {(idea.earlier?.length ?? 0) + 1}.{" "}
                  <Link className="dt-link" href={stagePath(session.id, "studio")}>
                    See its new 3D model and design scores
                  </Link>
                  , then judge again.
                </p>
              ) : (
                <ReworkBox idea={idea} from="sharks" feedback={sharkFeedback(session, idea)} intro="Built from the four verdicts on this version. The new version goes back to Prototype and then to the Sharks." />
              )}
              <VersionTrail session={session} idea={idea} focus="sharks" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
