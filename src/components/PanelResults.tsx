"use client";
// Shark Panel results: the Panel's pick, ideas ranked by D/V/F totals, and for each idea
// the judges' scorecard with each Shark's verdict and tough question.
import { MessageCircleQuestion } from "lucide-react";
import { panelIdeas, results } from "@/lib/flow";
import type { Session } from "@/lib/schemas";
import { SHARKS } from "../../config/sharks";
import { GROUPS } from "../../config/rubric";
import Scorecard from "./Scorecard";
import { SharkBadge } from "./SharkAvatar";

export { SharkBadge };

export function Verdicts({ session, ideaId }: { session: Session; ideaId: string }) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {SHARKS.map((sh) => {
        const e = session.panel!.evaluations.find((x) => x.idea_id === ideaId && x.shark_id === sh.id);
        if (!e) return null;
        return (
          <div key={sh.id} className="space-y-3">
            <SharkBadge id={sh.id} compact />
            <p className="leading-relaxed">{e.verdict}</p>
            <p className="flex gap-2 border-l-4 border-ink pl-3 font-medium">
              <MessageCircleQuestion className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <span>{e.question}</span>
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function PanelResults({ session }: { session: Session }) {
  const panel = session.panel!;
  const ranked = results(session);
  const ideas = panelIdeas(session);
  const rec = session.ideas.find((i) => i.id === panel.recommendation.idea_id)!;
  const recResult = ranked.find((r) => r.idea.id === rec.id);

  return (
    <div className="space-y-12">
      <section className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-end">
        <div className="space-y-3">
          <p className="label">The Panel&apos;s pick</p>
          <h2 className="heading text-[2rem] sm:text-[40px]">Start with {rec.name}</h2>
          <p className="prose-width text-[17px] leading-relaxed">{panel.recommendation.rationale}</p>
        </div>
        {recResult && (
          <p className="num text-right lg:text-right">
            <span className="text-[56px] sm:text-[80px] font-bold leading-none">{recResult.total.toFixed(1)}</span>
            <span className="text-2xl text-slate"> / 45</span>
          </p>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="ranking">
        <h3 id="ranking" className="heading text-2xl">
          Ranking
        </h3>
        <div className="overflow-x-auto rounded-md border border-rule bg-sheet">
          <table className="w-full min-w-[480px] text-[15px]">
            <thead>
              <tr className="label text-left">
                <th className="p-3 font-medium">Rank</th>
                <th className="p-3 font-medium">Idea</th>
                {GROUPS.map((g) => (
                  <th key={g} className="p-3 text-right font-medium">
                    {g} <span className="font-normal">/ 15</span>
                  </th>
                ))}
                <th className="p-3 text-right font-medium">Total / 45</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((r, i) => (
                <tr key={r.idea.id} className="border-t border-rule">
                  <td className="p-3 num text-xl font-semibold">{i + 1}</td>
                  <td className="p-3 font-semibold">{r.idea.name}</td>
                  {GROUPS.map((g) => (
                    <td key={g} className="p-3 text-right num text-lg">
                      {r.groups[g].toFixed(1)}
                    </td>
                  ))}
                  <td className="p-3 text-right num text-xl font-bold">{r.total.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {ideas.map((idea) => (
        <section key={idea.id} className="space-y-5" aria-label={`Scorecard for ${idea.name}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink pb-2">
            <h3 className="heading text-2xl">{idea.name}</h3>
            <span className="num text-xl font-semibold">{ranked.find((r) => r.idea.id === idea.id)?.total.toFixed(1)} / 45</span>
          </div>
          <Scorecard session={session} ideaId={idea.id} />
          <Verdicts session={session} ideaId={idea.id} />
        </section>
      ))}
    </div>
  );
}
