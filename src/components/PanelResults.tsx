"use client";
// Shark Panel results: recommendation, ideas × D/V/F table, ranked list, and each
// Shark's scores, verdict and tough question.
import { panelIdeas, results } from "@/lib/flow";
import type { Session } from "@/lib/schemas";
import { SHARKS } from "../../config/sharks";
import { CRITERIA, GROUPS, RUBRIC } from "../../config/rubric";
import { Criterion, GROUP_STYLE } from "./Rubric";

export function SharkBadge({ id, compact }: { id: string; compact?: boolean }) {
  const sh = SHARKS.find((s) => s.id === id)!;
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/40 bg-ocean text-xl" aria-hidden>
        {sh.avatar}
      </span>
      <div className="min-w-0">
        <div className="display text-xl leading-none">{sh.name}</div>
        <div className="text-xs text-gold-soft">{sh.role}</div>
        {!compact && <div className="text-xs text-muted">{sh.focus}</div>}
      </div>
    </div>
  );
}

export default function PanelResults({ session }: { session: Session }) {
  const panel = session.panel!;
  const ranked = results(session);
  const ideas = panelIdeas(session);
  const rec = session.ideas.find((i) => i.id === panel.recommendation.idea_id)!;
  const max = 45;

  return (
    <div className="space-y-10">
      {/* Recommendation */}
      <section className="rounded-xl border border-gold/50 bg-gold/5 p-6 shadow-[0_0_60px_-30px_rgb(232_181_74/0.8)]">
        <div className="kicker">Focus on this first</div>
        <div className="display text-5xl mt-2 text-gold">{rec.name}</div>
        <p className="mt-3 max-w-3xl leading-relaxed text-ink/90">{panel.recommendation.rationale}</p>
      </section>

      {/* Table + ranked list */}
      <section className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="card p-0! overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="p-3">Idea</th>
                {GROUPS.map((g) => (
                  <th key={g} className={`p-3 text-right ${GROUP_STYLE[g]}`}>
                    {g[0]} <span className="normal-case text-muted">/15</span>
                  </th>
                ))}
                <th className="p-3 text-right">Total /45</th>
              </tr>
            </thead>
            <tbody>
              {ideas.map((idea) => {
                const r = ranked.find((x) => x.idea.id === idea.id)!;
                return (
                  <tr key={idea.id} className="border-t border-line">
                    <td className="p-3 font-semibold">{idea.name}</td>
                    {GROUPS.map((g) => (
                      <td key={g} className="p-3 text-right tabular-nums">
                        {r.groups[g].toFixed(1)}
                      </td>
                    ))}
                    <td className="p-3 text-right font-semibold tabular-nums">{r.total.toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ol className="space-y-3">
          {ranked.map((r, i) => (
            <li key={r.idea.id} className="flex items-center gap-3">
              <span className={`display text-4xl w-8 ${i === 0 ? "text-gold" : "text-muted"}`}>{i + 1}</span>
              <div className="flex-1">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{r.idea.name}</span>
                  <span className="tabular-nums text-muted">{r.total.toFixed(1)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-line overflow-hidden flex">
                  <span className="bg-near" style={{ width: `${(r.groups.Desirability / max) * 100}%` }} />
                  <span className="bg-gold" style={{ width: `${(r.groups.Viability / max) * 100}%` }} />
                  <span className="bg-stretch" style={{ width: `${(r.groups.Feasibility / max) * 100}%` }} />
                </div>
              </div>
            </li>
          ))}
          <li className="text-xs text-muted">
            Bar: <span className="text-near">Desirability</span> · <span className="text-gold">Viability</span> ·{" "}
            <span className="text-stretch">Feasibility</span>
          </li>
        </ol>
      </section>

      {/* Verdicts per idea */}
      {ideas.map((idea) => (
        <section key={idea.id} className="space-y-3">
          <h3 className="display text-3xl border-b border-line pb-2">{idea.name}</h3>
          <div className="grid gap-4 md:grid-cols-3">
            {SHARKS.map((sh) => {
              const e = panel.evaluations.find((x) => x.idea_id === idea.id && x.shark_id === sh.id);
              if (!e) return null;
              return (
                <div key={sh.id} className="card space-y-3 text-sm">
                  <SharkBadge id={sh.id} compact />
                  <div className="grid grid-cols-9 gap-1 text-center">
                    {CRITERIA.map((c) => {
                      const g = RUBRIC.find((r) => r.id === c)!.group;
                      return (
                        <Criterion key={c} id={c}>
                          <span className="block rounded border border-line bg-ocean/60 py-1">
                            <span className={`block text-[9px] ${GROUP_STYLE[g]}`}>{c}</span>
                            <span className="block font-semibold tabular-nums">{e.scores[c]}</span>
                          </span>
                        </Criterion>
                      );
                    })}
                  </div>
                  <p className="text-ink/90">{e.verdict}</p>
                  <p className="rounded-lg border border-gold/30 bg-gold/5 p-2 text-gold-soft">
                    <span className="kicker text-[10px]!">Tough question</span>
                    <br />
                    {e.question}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
