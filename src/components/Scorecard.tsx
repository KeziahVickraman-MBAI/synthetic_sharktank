"use client";
// The judges' scorecard: one column per Shark, nine criteria rows, D/V/F subtotal bands,
// and the total. Rows where the Sharks are 2+ points apart get an amber left border and a "Split" tag.
// Scores are plain numbers; only 4–5 (strong) and 1–2 (weak) are coloured.
// On small screens it scrolls horizontally inside its own container.
import { GitCompareArrows } from "lucide-react";
import type { Session } from "@/lib/schemas";
import { SHARKS } from "../../config/sharks";
import { GROUPS, RUBRIC } from "../../config/rubric";
import { Criterion } from "./Rubric";
import { SharkAvatar } from "./SharkAvatar";

const tone = (v: number) => (v >= 4 ? "text-strong" : v <= 2 && v > 0 ? "text-weak" : "text-ink");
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
                      <th
                        scope="row"
                        className={`sticky left-0 z-10 w-[11rem] min-w-[11rem] bg-sheet p-3 text-left font-normal sm:w-auto ${split ? "border-l-[3px] border-l-split-ink pl-[9px]" : ""}`}
                      >
                        <span className="flex flex-wrap items-center gap-x-2">
                          <Criterion id={c.id} />
                          {split && (
                            <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-split-ink">
                              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden /> Split
                            </span>
                          )}
                        </span>
                      </th>
                      {vals.map((v, i) => (
                        <td key={i} className={`p-3 text-center num text-[22px] font-semibold ${tone(v)}`}>
                          {v || "–"}
                        </td>
                      ))}
                      <td className="p-3 text-center num text-xl text-slate">{fmt(avg(vals))}</td>
                    </tr>
                  );
                }),
                <tr key={g} className="border-t-2 border-slate/60">
                  <th scope="row" className="sticky left-0 z-10 bg-sheet p-3 text-left text-[17px] font-semibold">
                    {g} <span className="font-normal text-slate">/ 15</span>
                  </th>
                  {sums.map((v, i) => (
                    <td key={i} className="p-3 text-center num text-[24px] font-semibold">
                      {v}
                    </td>
                  ))}
                  <td className="p-3 text-center num text-[24px] font-semibold">{fmt(Math.round(avg(sums) * 10) / 10)}</td>
                </tr>,
              ];
            })}
            <tr className="border-t-4 border-ink">
              <th scope="row" className="sticky left-0 z-10 bg-sheet p-3 text-left text-[17px] font-semibold">
                Total <span className="font-normal text-slate">/ 45</span>
              </th>
              {totals.map((v, i) => (
                <td key={i} className="p-3 text-center num text-[26px] font-semibold">
                  {v}
                </td>
              ))}
              <td className="p-3 text-center num text-[26px] font-semibold">{fmt(Math.round(avg(totals) * 10) / 10)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="border-t border-rule px-3 py-2 label">
        <span className="font-semibold text-strong">Green</span> = 4–5 strong · <span className="font-semibold text-weak">pink</span> = 1–2 weak ·{" "}
        <span className="inline-block h-3 w-[3px] bg-split-ink align-middle" aria-hidden /> amber edge = split (Sharks 2+ points apart). Hover a criterion for its anchors.
      </p>
    </div>
  );
}
