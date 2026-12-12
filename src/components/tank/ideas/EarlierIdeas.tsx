"use client";
// Ideas made before the Ideas stage grouped them by industry (sessions from the earlier Idea Tree
// flow). They have no industry, so the graph cannot place them; they are listed here instead, with
// the same nodes, so they can still be read, kept, augmented, printed and judged.
import { useMemo } from "react";
import type { Idea, TankSession } from "@/lib/tank/types";
import { IdeaNode, type NodeActions } from "./IdeaGraph";

export default function EarlierIdeas({ session, ideas, selectedId, onSelect, ...actions }: { session: TankSession; ideas: Idea[]; selectedId: string | null; onSelect: (idea: Idea) => void } & NodeActions) {
  const groups = useMemo(() => {
    const novelty = (i: Idea) => session.novelty?.points[i.id]?.index ?? -1;
    const byNovelty = (a: Idea, b: Idea) => Number(b.shortlisted) - Number(a.shortlisted) || novelty(b) - novelty(a);
    return [
      { id: "mine", title: "Your ideas", ideas: ideas.filter((i) => i.set === "platform" && !i.pruned).sort(byNovelty) },
      { id: "set-aside", title: "Set aside earlier", ideas: ideas.filter((i) => i.set === "platform" && i.pruned).sort(byNovelty) },
      { id: "obvious", title: "What any AI suggests", ideas: ideas.filter((i) => i.set === "baseline").sort(byNovelty) },
    ].filter((g) => g.ideas.length);
  }, [ideas, session.novelty]);
  return (
    <section aria-labelledby="earlier-ideas" className="space-y-6">
      <div>
        <h2 id="earlier-ideas" className="text-xl">
          Earlier ideas
        </h2>
        <p className="mt-1 text-sm text-mist">Made before ideas were grouped by industry. They are kept, printed and judged exactly as before.</p>
      </div>
      {groups.map((g) => (
        <div key={g.id} className="space-y-2">
          <p className="dt-label">
            {g.title} <span className="dt-num">({g.ideas.length})</span>
          </p>
          <ul className="workspace-stack grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {g.ideas.map((idea) => (
              <li key={idea.id}>
                <IdeaNode idea={idea} session={session} selected={selectedId === idea.id} onSelect={onSelect} {...actions} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
