"use client";

import type { Industry } from "../../../../config/tank/industries";
import { industryIdeas, obviousIdea, type Idea, type TankSession } from "@/lib/tank/types";
import { MAX_SHORTLIST } from "@/lib/tank/actions";
import { Button } from "@/components/ui/button";
import IdeaThumb from "../IdeaThumb";

export default function IdeaCards({ session, industries, onSelect, onKeep, isKeeping, onShuffle, onRemove, working, canRemove }: {
  session: TankSession;
  industries: Industry[];
  onSelect: (idea: Idea) => void;
  onKeep: (idea: Idea) => void;
  isKeeping: (id: string) => boolean;
  onShuffle: (industry: Industry) => void;
  onRemove: (industry: Industry) => void;
  working: boolean;
  canRemove: boolean;
}) {
  const full = session.ideas.filter((i) => i.shortlisted).length >= MAX_SHORTLIST;
  return <div className="space-y-10">
    {industries.map((industry) => {
      const baseline = obviousIdea(session, industry.id);
      return <section key={industry.id} aria-labelledby={`direction-${industry.id}`} className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-t border-line pt-5">
          <div className="max-w-2xl">
            <h2 id={`direction-${industry.id}`} className="text-xl">{industry.name}</h2>
            <p className="mt-1 text-sm text-mist">{industry.description}</p>
          </div>
          <details className="text-sm text-mist-hi">
            <summary className="min-h-11 cursor-pointer py-2">Manage direction</summary>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" disabled={working} onClick={() => onShuffle(industry)}>Get different ideas</Button>
              <Button variant="ghost" disabled={working || !canRemove} onClick={() => onRemove(industry)}>Remove direction</Button>
            </div>
          </details>
        </div>
        <ul className="workspace-stack grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {industryIdeas(session, industry.id).map((idea) => <li key={idea.id} className={`flex flex-col rounded-xl border bg-navy p-5 ${idea.shortlisted ? "border-cyan" : "border-line"}`}>
            <div className="flex items-center gap-3">
              <IdeaThumb idea={idea} size={48} className="shrink-0 [&_.dt-sonar-ring]:hidden" />
              <h3 className="text-lg font-semibold text-foam">{idea.name}</h3>
            </div>
            <p className="mt-4 text-[15px] text-mist-hi">{idea.pitch}</p>
            {idea.change && <p className="mt-3 text-sm text-mist"><span className="font-medium text-foam">What changed: </span>{idea.change}</p>}
            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              <Button variant="ghost" onClick={() => onSelect(idea)} aria-label={`Read ${idea.name}`}>Read idea</Button>
              <Button variant={idea.shortlisted ? "outline" : "secondary"} aria-pressed={idea.shortlisted} disabled={isKeeping(idea.id) || (full && !idea.shortlisted)} onClick={() => onKeep(idea)} aria-label={idea.shortlisted ? `Remove ${idea.name} from shortlist` : `Keep ${idea.name}`}>
                {isKeeping(idea.id) ? "Saving…" : idea.shortlisted ? "Kept ✓" : "Keep idea"}
              </Button>
            </div>
          </li>)}
        </ul>
        {baseline && <details className="text-sm text-mist">
          <summary className="min-h-11 cursor-pointer py-2">Compare with the baseline answer</summary>
          <div className="max-w-2xl space-y-2 border-l-2 border-line pl-4">
            <p className="font-medium text-foam">{baseline.name}</p>
            <p>{baseline.pitch}</p>
            <Button variant="ghost" onClick={() => onSelect(baseline)}>Read baseline</Button>
          </div>
        </details>}
      </section>;
    })}
  </div>;
}
