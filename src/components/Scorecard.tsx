"use client";
// The judges' scorecard: one column per Shark, nine criteria rows, D/V/F subtotal bands,
// and the total. Rows where the Sharks are 2+ points apart are highlighted.
// On small screens it scrolls horizontally inside its own container.
import { GitCompareArrows } from "lucide-react";
import type { Session } from "@/lib/schemas";
import { SHARKS } from "../../config/sharks";
import { GROUPS, RUBRIC } from "../../config/rubric";
import { Criterion } from "./Rubric";
import { SharkAvatar } from "./SharkAvatar";

const tone = (v: number) => (v >= 4 ? "bg-strong-soft text-strong" : v <= 2 ? "bg-weak-soft text-weak" : "text-ink");
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function Scorecard({ session, ideaId }: { session: Session; ideaId: string }) {
  const evals = SHARKS.map((sh) => session.panel?.evaluations.find((e) => e.idea_id === ideaId && e.shark_id === sh.id));
  const avg = (vals: number[]) => vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
  const groupSum = (i: number, ids: string[]) => ids.reduce((n, id) => n + (evals[i]?.scores[id as never] ?? 0), 0);
  const allIds = RUBRIC.map((c) => c.id);
  const totals = SHARKS.map((_, i) => groupSum(i, allIds));

  return (
    <div className="overflow-hidden rounded-md border border-rule bg-sheet">
      <div className="h-1.5 bg-ink" aria-hidden />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-[15px]">
          <caption className="sr-only">Shark scorecard, scores from 1 to 5</caption>
          <thead>
            <tr className="text-left">
              <th scope="col" className="sticky left-0 z-10 bg-sheet p-3 label font-medium align-bottom">
                Criterion
              </th>
              {SHARKS.map((sh) => (
                <th key={sh.id} scope="col" className="p-3 text-center align-bottom font-normal">
                  <span className="flex flex-col items-center gap-1">
                    <SharkAvatar id={sh.id} size="sm" />
                    <span className="text-sm font-semibold">{sh.name.split(" ")[0]}</span>
                  </span>
                </th>
              ))}
              <th scope="col" className="p-3 text-center label font-medium align-bottom">
                Average
              </th>
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((g) => {
              const crit = RUBRIC.filter((c) => c.group === g);
              const sums = SHARKS.map((_, i) => groupSum(i, crit.map((c) => c.id)));
              return [
                ...crit.map((c) => {
                  const vals = evals.map((e) => e?.scores[c.id] ?? 0);
                  const split = Math.max(...vals) - Math.min(...vals) >= 2;
                  return (
                    <tr key={c.id} className="border-t border-rule/70">
                      <th scope="row" className={`sticky left-0 z-10 w-[11rem] min-w-[11rem] p-3 text-left font-normal sm:w-auto ${split ? "bg-split text-split-ink" : "bg-sheet"}`}>
                        <span className="flex flex-wrap items-center gap-x-2">
                          <Criterion id={c.id} />
                          {split && (
                            <span className="inline-flex items-center gap-1 text-[13px] font-semibold">
                              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden /> Split
                            </span>
                          )}
                        </span>
                      </th>
                      {vals.map((v, i) => (
                        <td key={i} className="p-1.5 text-center">
                          <span className={`num inline-grid h-11 w-11 place-items-center rounded text-[26px] font-semibold ${tone(v)}`}>{v || "–"}</span>
                        </td>
                      ))}
                      <td className={`p-3 text-center num text-xl ${split ? "bg-split text-split-ink" : "text-slate"}`}>{fmt(avg(vals))}</td>
                    </tr>
                  );
                }),
                <tr key={g} className="bg-paper border-t-2 border-ink/80">
                  <th scope="row" className="sticky left-0 z-10 bg-paper p-3 text-left font-semibold">
                    {g} <span className="font-normal text-slate">/ 15</span>
                  </th>
                  {sums.map((v, i) => (
                    <td key={i} className="p-3 text-center num text-[22px] font-semibold">
                      {v}
                    </td>
                  ))}
                  <td className="p-3 text-center num text-[22px] font-semibold">{fmt(Math.round(avg(sums) * 10) / 10)}</td>
                </tr>,
              ];
            })}
            <tr className="bg-ink text-paper">
              <th scope="row" className="sticky left-0 z-10 bg-ink p-3 text-left font-semibold">
                Total <span className="font-normal text-paper/80">/ 45</span>
              </th>
              {totals.map((v, i) => (
                <td key={i} className="p-3 text-center num text-[26px] font-bold">
                  {v}
                </td>
              ))}
              <td className="p-3 text-center num text-[26px] font-bold">{fmt(Math.round(avg(totals) * 10) / 10)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="border-t border-rule px-3 py-2 label flex flex-wrap gap-x-4 gap-y-1">
        <span>
          <span className="inline-block h-3 w-3 rounded-sm bg-strong-soft border border-strong align-middle" /> 4–5 strong
        </span>
        <span>
          <span className="inline-block h-3 w-3 rounded-sm bg-weak-soft border border-weak align-middle" /> 1–2 weak
        </span>
        <span>
          <span className="inline-block h-3 w-3 rounded-sm bg-split border border-split-ink align-middle" /> Split: Sharks 2+ points apart
        </span>
        <span>Hover or focus a criterion for its 1 / 3 / 5 anchors.</span>
      </p>
    </div>
  );
}
