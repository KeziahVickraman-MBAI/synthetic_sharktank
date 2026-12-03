"use client";
// Shark Panel results, with progressive disclosure:
// a) the verdict, b) one compact D/V/F comparison, c) where the Sharks disagree,
// d) the Sharks' verdicts in tabs (one idea at a time), e) the full scorecard behind a toggle.
// The Gate 3 action and the reference material (personas, rubric) are rendered by PanelStep.
import { ChevronDown, MessageCircleQuestion, Scale } from "lucide-react";
import { useId, useRef, useState } from "react";
import { panelIdeas, results, type IdeaResult } from "@/lib/flow";
import type { Session } from "@/lib/schemas";
import { SHARKS } from "../../config/sharks";
import { GROUPS, RUBRIC, type CriterionId } from "../../config/rubric";
import Scorecard from "./Scorecard";
import { SharkBadge } from "./SharkAvatar";

export { SharkBadge };

const fmt1 = (n: number) => n.toFixed(1);
/** Keep single-word mascot names intact; shorten multi-part display names. */
export const shortName = (name: string) => name.split(" ").slice(0, -1).join(" ") || name;
// Short criterion names for one-line sentences (the full labels stay in the scorecard).
const SHORT: Partial<Record<CriterionId, string>> = {
  D2: "Differentiation",
  V2: "Repeat purchase / bundling",
  V3: "Shipping & returns risk",
  F1: "Sourcing via current suppliers",
  F2: "Regulatory/safety complexity",
};
const critName = (id: CriterionId) => SHORT[id] ?? RUBRIC.find((c) => c.id === id)!.label;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Criteria where the Sharks are 2+ points apart for one idea, largest split first (max 3). */
function splits(session: Session, ideaId: string) {
  const evs = SHARKS.map((sh) => ({ sh, e: session.panel!.evaluations.find((x) => x.idea_id === ideaId && x.shark_id === sh.id) })).filter((x) => x.e);
  return RUBRIC.map((c) => {
    const scores = evs.map(({ sh, e }) => ({ name: shortName(sh.name), v: e!.scores[c.id] }));
    const max = Math.max(...scores.map((s) => s.v));
    const min = Math.min(...scores.map((s) => s.v));
    const high = scores.filter((s) => s.v === max);
    const rest = scores.filter((s) => s.v !== max).sort((a, b) => b.v - a.v);
    return { id: c.id, spread: max - min, text: `${list(high.map((s) => `${s.name} ${s.v}`))} vs ${list(rest.map((s) => `${s.name} ${s.v}`))}` };
  })
    .filter((x) => x.spread >= 2)
    .sort((a, b) => b.spread - a.spread)
    .slice(0, 3);
}

/** "Close call" line, shown when the top two are within 3 points. */
export function closeness(ranked: IdeaResult[]) {
  if (ranked.length < 2) return null;
  const gap = ranked[0].total - ranked[1].total;
  if (gap > 3) return null;
  const spread = ranked[0].total - ranked[ranked.length - 1].total;
  const lead =
    gap === 0
      ? `${ranked[0].idea.name} and ${ranked[1].idea.name} are tied on ${fmt1(ranked[0].total)}.`
      : ranked.length === 3 && spread <= 3
        ? `all three ideas are within ${fmt1(spread)} points.`
        : `${ranked[0].idea.name} leads ${ranked[1].idea.name} by ${fmt1(gap)} points.`;
  return `Close call: ${lead} Consider the trade-offs before choosing.`;
}

// ---------- d) verdicts for one idea ----------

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

// ---------- b) comparison ----------

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="num w-10 shrink-0 text-right text-lg font-semibold" aria-label={`${label} ${fmt1(value)} out of ${max}`}>
        {fmt1(value)}
      </span>
      <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-rule">
        <span className="block h-full rounded-full bg-slate" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </span>
    </span>
  );
}

function Comparison({ ranked, recId }: { ranked: IdeaResult[]; recId: string }) {
  const pick = (id: string) => id === recId && <span className="chip ml-2 align-middle">Panel&apos;s pick</span>;
  return (
    <section className="space-y-3" aria-labelledby="compare">
      <h3 id="compare" className="heading text-2xl">
        How the ideas compare
      </h3>
      {/* Desktop and tablet: one compact table */}
      <div className="hidden overflow-hidden rounded-xl border border-rule bg-sheet sm:block">
        <table className="w-full text-[15px]">
          <caption className="sr-only">Average Shark scores per idea: desirability, viability and feasibility out of 15, total out of 45</caption>
          <thead>
            <tr className="label text-left">
              <th scope="col" className="p-3 font-medium">
                Idea
              </th>
              {GROUPS.map((g) => (
                <th key={g} scope="col" className="p-3 font-medium">
                  {g} <span className="font-normal">/ 15</span>
                </th>
              ))}
              <th scope="col" className="p-3 font-medium">
                Total <span className="font-normal">/ 45</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((r) => (
              <tr key={r.idea.id} className="border-t border-rule">
                <th scope="row" className="p-3 text-left font-semibold">
                  {r.idea.name}
                  {pick(r.idea.id)}
                </th>
                {GROUPS.map((g) => (
                  <td key={g} className="p-3">
                    <Bar value={r.groups[g]} max={15} label={g} />
                  </td>
                ))}
                <td className="p-3">
                  <Bar value={r.total} max={45} label="Total" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Phones: one card per idea */}
      <ul className="space-y-3 sm:hidden">
        {ranked.map((r) => (
          <li key={r.idea.id} className="card space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                {r.idea.name}
                {pick(r.idea.id)}
              </span>
              <span className="num shrink-0 text-xl font-semibold">
                {fmt1(r.total)} <span className="text-sm font-normal text-slate">/ 45</span>
              </span>
            </div>
            <dl className="space-y-1.5">
              {GROUPS.map((g) => (
                <div key={g} className="grid grid-cols-[6.5rem_1fr] items-center gap-2">
                  <dt className="label">{g}</dt>
                  <dd>
                    <Bar value={r.groups[g]} max={15} label={g} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- d + e) tabs ----------

function IdeaTabs({ session, ranked, recId }: { session: Session; ranked: IdeaResult[]; recId: string }) {
  const ideas = panelIdeas(session);
  const [active, setActive] = useState(recId);
  const [open, setOpen] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();

  function onKey(e: React.KeyboardEvent, i: number) {
    const n = ideas.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(ideas[next].id);
    tabs.current[next]?.focus();
  }

  const idea = ideas.find((i) => i.id === active) ?? ideas[0];
  return (
    <section className="space-y-5" aria-labelledby="verdicts">
      <h3 id="verdicts" className="heading text-2xl">
        The Sharks&apos; verdicts
      </h3>
      <div role="tablist" aria-label="Ideas" className="flex overflow-x-auto border-b border-rule">
        {ideas.map((i, n) => {
          const on = i.id === idea.id;
          return (
            <button
              key={i.id}
              ref={(el) => {
                tabs.current[n] = el;
              }}
              role="tab"
              id={`${base}-tab-${n}`}
              aria-selected={on}
              aria-controls={`${base}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i.id)}
              onKeyDown={(e) => onKey(e, n)}
              className={`-mb-px min-h-11 shrink-0 whitespace-nowrap border-b-[3px] px-4 py-2 focus-visible:outline-offset-[-3px] text-[15px] transition-colors ${
                on ? "border-action font-semibold text-ink" : "border-transparent text-slate hover:text-ink"
              }`}
            >
              {i.name} <span className="num text-slate">{fmt1(ranked.find((r) => r.idea.id === i.id)?.total ?? 0)}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${ideas.indexOf(idea)}`} tabIndex={0} className="space-y-5 rounded-md">
        <Verdicts session={session} ideaId={idea.id} />
        <div>
          <button className="btn" aria-expanded={open} aria-controls={`${base}-scorecard`} onClick={() => setOpen(!open)}>
            {open ? "Hide full scorecard" : "Show full scorecard"}
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </div>
        <div id={`${base}-scorecard`} hidden={!open}>
          {open && <Scorecard session={session} ideaId={idea.id} />}
        </div>
      </div>
    </section>
  );
}

// ---------- the whole results block (a–e) ----------

export default function PanelResults({ session, decision }: { session: Session; decision?: React.ReactNode }) {
  const panel = session.panel!;
  const ranked = results(session);
  const rec = session.ideas.find((i) => i.id === panel.recommendation.idea_id)!;
  const recResult = ranked.find((r) => r.idea.id === rec.id);
  // Main risk: the tough question from the Shark who scored the pick lowest.
  const recEvals = panel.evaluations.filter((e) => e.idea_id === rec.id);
  const sum = (e: (typeof recEvals)[number]) => Object.values(e.scores).reduce((a, b) => a + b, 0);
  const risk = [...recEvals].sort((a, b) => sum(a) - sum(b))[0];
  const riskShark = risk && SHARKS.find((s) => s.id === risk.shark_id);
  const close = closeness(ranked);
  const ideasWithSplits = ranked.map((r) => ({ idea: r.idea, items: splits(session, r.idea.id) }));

  return (
    <div className="space-y-5">
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* a) Verdict */}
      <section className="space-y-4" aria-labelledby="pick">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <div>
            <p className="label">THE VERDICT / THE PANEL&apos;S PICK</p>
            <h2 id="pick" className="display-heading mt-2 text-3xl sm:text-[40px]">
              {rec.name}
            </h2>
          </div>
          {recResult && (
            <p className="num pb-1">
              <span className="text-xl font-semibold leading-none">{fmt1(recResult.total)}</span>
              <span className="text-lg text-slate"> / 45</span>
            </p>
          )}
        </div>
        <div><h3 className="mb-1 text-sm font-semibold text-slate">Why this product</h3><p className="max-w-[60ch] text-base leading-relaxed">{panel.recommendation.rationale}</p></div>
        {risk && riskShark && (
          <p className="flex gap-2 rounded-md border-l-[3px] border-split-ink bg-split p-3 text-sm leading-relaxed">
            <MessageCircleQuestion className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <span>
              <span className="mb-1 block font-semibold">Check this before you commit</span> {risk.question}{" "}
              <span className="mt-2 block text-xs text-slate">Question from {shortName(riskShark.name)}</span>
            </span>
          </p>
        )}
        {close && (
          <p className="flex items-start gap-2 text-sm leading-relaxed text-slate">
            <Scale className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            {close}
          </p>
        )}
      </section>

      {decision && <aside className="rounded-lg border border-rule bg-sheet p-5" aria-label="Your product choice">{decision}</aside>}
      </div>
      <details className="border-t border-rule pt-2">
        <summary className="min-h-11 py-2 font-medium">Compare all {ranked.length} products · scores and trade-offs</summary>
        <div className="mt-3"><Comparison ranked={ranked} recId={rec.id} /></div>
      </details>

      <details className="border-t border-rule pt-4">
        <summary className="min-h-11 py-2 font-medium">Explore the Sharks’ feedback and detailed scores</summary>
        <div className="mt-5 space-y-8">
      {/* c) Where the Sharks disagree */}
      <section className="space-y-3" aria-labelledby="disagree">
        <h3 id="disagree" className="heading text-2xl">
          Where the Sharks disagree
        </h3>
        <div className="grid gap-6 md:grid-cols-3">
          {ideasWithSplits.map(({ idea, items }) => (
            <div key={idea.id} className="space-y-2">
              <p className="font-semibold">{idea.name}</p>
              {items.length ? (
                <ul className="space-y-2">
                  {items.map((x) => (
                    <li key={x.id} className="border-l-[3px] border-split-ink pl-3 text-[15px]">
                      <span className="font-semibold">{critName(x.id)}:</span> {x.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[15px] text-slate">No splits: the Sharks broadly agree.</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* d + e) Verdicts and full scorecards, one idea at a time */}
      <IdeaTabs session={session} ranked={ranked} recId={rec.id} />
        </div>
      </details>
    </div>
  );
}
