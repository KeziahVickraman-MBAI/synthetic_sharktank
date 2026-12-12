"use client";
// Stage 4b on the Ideas page: every idea on two axes.
//   across  distance from what any AI suggests (the novelty index)
//   up      distance from the closest real product (the shelf index, src/lib/tank/shelf.ts)
// Both are 0-100 on the same curve. The dotted line at 20 is "as close as two rival products are
// to each other". The split at 50 is a proposal, drawn as one and labelled as one.
// Ideas in an industry with no shelf get no dot, only a line saying so.
// Beside it, "Ask an AI yourself" (AskPanel): a plain question's answers land as purple diamonds.
import { useState } from "react";
import { shelfProduct } from "../../../../config/tank/shelf";
import { plottedRuns } from "@/lib/tank/ask";
import { NO_SHELF_LABEL } from "@/lib/tank/shelf";
import { askModelLabel, type Idea, type TankSession } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import AskPanel, { ASK_COLOR } from "./AskPanel";
import ChatGap from "./ChatGap";
import { checkedOn } from "./ShelfCheck";

const W = 640;
const H = 420;
const M = { top: 20, right: 24, bottom: 52, left: 60 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;
const SPLIT = 50; // proposed, not agreed
const RIVAL = 20;

/** The four boxes the split makes, each with its meaning for the store owner. Soft fills; the text stays in ink. */
const QUADRANTS = [
  { id: "new", hi: true, far: true, title: "Further from both references", fill: "var(--color-strong-soft)", swatch: "var(--color-strong)", ink: "var(--color-strong)", meaning: "Further from the baseline answers and the products in our reference set. Investigate with a prototype and wider market research." },
  { id: "gap", hi: true, far: false, title: "Obvious, not yet sold", fill: "var(--color-cyan-soft)", swatch: "var(--color-cyan)", ink: "var(--color-cyan)", meaning: "Close to the baseline answers, but further from the products in our reference set. Check whether a real market gap exists." },
  { id: "sold", hi: false, far: true, title: "Fresh idea, already sold", fill: "var(--color-split)", swatch: "#c08a1e", ink: "var(--color-split-ink)", meaning: "Further from the baseline answers, but close to a reference product. Check how it could differ." },
  { id: "metoo", hi: false, far: false, title: "Me-too", fill: "var(--color-weak-soft)", swatch: "var(--color-weak)", ink: "var(--color-weak)", meaning: "Close to both baseline answers and reference products. Look for a meaningful difference in audience, price or delivery." },
] as const;
type Quadrant = (typeof QUADRANTS)[number];
const quadrantOf = (nx: number, sy: number): Quadrant => QUADRANTS.find((q) => q.far === nx >= SPLIT && q.hi === sy >= SPLIT)!;

const x = (v: number) => M.left + (v / 100) * PW;
const y = (v: number) => M.top + PH - (v / 100) * PH;

interface Dot {
  idea: Idea;
  nx: number;
  sy: number;
  nearest: string;
}

/** One answer from "Ask an AI yourself". */
interface AskDot {
  key: string;
  name: string;
  by: string;
  nx: number;
  sy: number;
  nearest: string;
}

export default function ShelfChart({ session, ideas, selectedId, onSelect }: { session: TankSession; ideas: Idea[]; selectedId: string | null; onSelect: (idea: Idea) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const shelf = session.shelf;
  const nov = session.novelty;
  if (!shelf || !nov) return (
    <div className="space-y-4">
      <p role="status" className="text-sm text-mist">The chart needs originality and product measurements before it can show comparisons. You can still ask your question below.</p>
      <AskPanel session={session} boxOf={(a, b) => quadrantOf(a, b).title} />
    </div>
  );

  const dots: Dot[] = [];
  const uncovered: Idea[] = [];
  for (const idea of ideas) {
    const p = shelf.points[idea.id];
    const n = nov.points[idea.id];
    if (p && !p.covered) uncovered.push(idea);
    else if (p?.index != null && n) dots.push({ idea, nx: Math.round(n.index), sy: p.index, nearest: shelfProduct(p.nearest)?.name ?? "?" });
  }
  if (!dots.length && !uncovered.length) return null;
  const asked: AskDot[] = plottedRuns(session).flatMap((r) =>
    r.ideas.flatMap((i, k) => (i.x != null && i.y != null ? [{ key: `ask:${r.id}:${k}`, name: i.name, by: askModelLabel(r.model), nx: i.x, sy: i.y, nearest: shelfProduct(i.nearest)?.name ?? "?" }] : [])),
  );
  const askFocus = asked.find((a) => a.key === hover);
  const obvious = dots.filter((d) => d.idea.set === "baseline");
  const ours = dots.filter((d) => d.idea.set !== "baseline");
  const focus = dots.find((d) => d.idea.id === (hover ?? selectedId));
  // Baseline labels: dots within 4 points of each other on both axes share one label, so names never overprint.
  const labelOf = new Map<string, string>();
  const labelX = new Map<string, number>(); // the label starts after the group's rightmost dot
  for (const d of obvious) {
    const host = obvious.find((o) => labelOf.has(o.idea.id) && Math.abs(o.nx - d.nx) <= 4 && Math.abs(o.sy - d.sy) <= 4);
    const short = d.idea.name.replace(/^AI /, "");
    if (host) {
      labelOf.set(host.idea.id, `${labelOf.get(host.idea.id)} · ${short}`);
      labelX.set(host.idea.id, Math.max(labelX.get(host.idea.id)!, d.nx));
    } else {
      labelOf.set(d.idea.id, short);
      labelX.set(d.idea.id, d.nx);
    }
  }

  const dot = (d: Dot) => {
    const base = d.idea.set === "baseline";
    const on = d.idea.id === hover || d.idea.id === selectedId;
    const label = `${d.idea.name}: ${d.nx} from what any AI suggests, ${d.sy} from the closest product (${d.nearest})`;
    return (
      <g
        key={d.idea.id}
        role="button"
        tabIndex={0}
        aria-label={label}
        className="cursor-pointer outline-none [&:focus-visible_circle.ring]:stroke-foam"
        onClick={() => onSelect(d.idea)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(d.idea))}
        onMouseEnter={() => setHover(d.idea.id)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(d.idea.id)}
        onBlur={() => setHover(null)}
      >
        <circle cx={x(d.nx)} cy={y(d.sy)} r={14} fill="transparent" />
        <circle className="ring" cx={x(d.nx)} cy={y(d.sy)} r={on ? 8 : 6} fill={base ? "var(--color-faded)" : "var(--color-cyan)"} stroke="var(--color-navy)" strokeWidth={2} />
        {(on || labelOf.has(d.idea.id)) && (
          <text x={x(on ? d.nx : (labelX.get(d.idea.id) ?? d.nx)) + 10} y={y(d.sy) + 4} fontSize={12} fill="var(--color-mist-hi)" className={cn(on && "font-semibold")}>
            {on ? d.idea.name.replace(/^AI /, "") : labelOf.get(d.idea.id)}
          </text>
        )}
      </g>
    );
  };

  const diamond = (a: AskDot) => {
    const on = a.key === hover;
    const r = on ? 9 : 7;
    const cx = x(a.nx);
    const cy = y(a.sy);
    return (
      <g
        key={a.key}
        tabIndex={0}
        aria-label={`Asked ${a.by}: ${a.name}: ${a.nx} from what any AI suggests, ${a.sy} from the closest product (${a.nearest})`}
        className="outline-none"
        onMouseEnter={() => setHover(a.key)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(a.key)}
        onBlur={() => setHover(null)}
      >
        <circle cx={cx} cy={cy} r={14} fill="transparent" />
        <path d={`M${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} L${cx - r} ${cy} Z`} fill={ASK_COLOR} stroke="var(--color-navy)" strokeWidth={2} />
        {on && (
          <text x={cx + 12} y={cy + 4} fontSize={12} fontWeight={600} fill="var(--color-mist-hi)">
            {a.name}
          </text>
        )}
      </g>
    );
  };

  return (
    <section id="shelf-chart" aria-labelledby="shelf-chart-title" className="scroll-mt-[120px] space-y-5 rounded-xl border border-line bg-navy p-4 sm:p-6">
      <div className="space-y-2">
        <h2 id="shelf-chart-title" className="text-lg font-semibold text-foam">
          Your ideas vs AI chat
        </h2>
        <p className="text-sm text-mist-hi">Further right: less like the baseline. Further up: less like reference products. Select a dot to explore.</p>
      </div>
      {nov.vs_chat && <ChatGap vs={nov.vs_chat} plainInBaseline={nov.plain_in_baseline ?? 0} />}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mist-hi" aria-hidden>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-faded" /> Baseline ({obvious.length})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-cyan" /> Your ideas ({ours.length})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2 rotate-45" style={{ background: ASK_COLOR }} /> AI chat ({asked.length})
        </span>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-8">
        <div className="min-w-0 space-y-3">
      {dots.length > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-[720px]" role="group" aria-label="Ideas by distance from AI suggestions (across) and from real products (up)">
          {QUADRANTS.map((q) => (
            <rect key={q.id} x={x(q.far ? SPLIT : 0)} y={y(q.hi ? 100 : SPLIT)} width={x(q.far ? 100 : SPLIT) - x(q.far ? SPLIT : 0)} height={y(q.hi ? SPLIT : 0) - y(q.hi ? 100 : SPLIT)} fill={q.fill} />
          ))}
          {QUADRANTS.map((q) => (
            <text key={q.id} x={q.far ? x(100) - 8 : x(0) + 8} y={q.hi ? y(100) + 18 : y(0) - 10} textAnchor={q.far ? "end" : "start"} fontSize={12} fontWeight={600} fill={q.ink}>
              {q.title}
            </text>
          ))}
          {[0, 25, 50, 75, 100].map((t) => (
            <g key={t} fontSize={11} fill="var(--color-mist)">
              <line x1={x(0)} x2={x(100)} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="dt-num">
                {t}
              </text>
              <text x={x(t)} y={H - M.bottom + 18} textAnchor="middle" className="dt-num">
                {t}
              </text>
            </g>
          ))}
          <line x1={x(SPLIT)} x2={x(SPLIT)} y1={y(0)} y2={y(100)} stroke="var(--color-line-strong)" strokeDasharray="5 4" />
          <line x1={x(0)} x2={x(100)} y1={y(SPLIT)} y2={y(SPLIT)} stroke="var(--color-line-strong)" strokeDasharray="5 4" />
          <line x1={x(0)} x2={x(100)} y1={y(RIVAL)} y2={y(RIVAL)} stroke="var(--color-coral)" strokeOpacity={0.5} strokeDasharray="2 3" />
          <text x={x(100) - 4} y={y(RIVAL) - 6} textAnchor="end" fontSize={11} fill="var(--color-coral)">
            as close as two rival products
          </text>
          <text x={M.left + PW / 2} y={H - 10} textAnchor="middle" fontSize={12} fill="var(--color-mist-hi)">
            Distance from baseline answers →
          </text>
          <text transform={`translate(16 ${M.top + PH / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill="var(--color-mist-hi)">
            Distance from reference products →
          </text>
          {[...obvious, ...ours].map(dot)}
          {asked.map(diamond)}
        </svg>
      )}
      {dots.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-sm text-mist-hi">Read the chart: regions and counts</summary>
        <ul className="grid max-w-[720px] gap-2 sm:grid-cols-2" aria-label="What each box means">
          {[QUADRANTS[1], QUADRANTS[0], QUADRANTS[3], QUADRANTS[2]].map((q) => {
            const inIt = dots.filter((d) => quadrantOf(d.nx, d.sy).id === q.id);
            const mine = inIt.filter((d) => d.idea.set !== "baseline").length;
            const theirs = inIt.length - mine;
            const fromYou = asked.filter((a) => quadrantOf(a.nx, a.sy).id === q.id).length;
            return (
              <li key={q.id} className="flex gap-2.5 rounded-lg border border-line p-2.5" style={{ background: q.fill }}>
                <span aria-hidden className="mt-1 inline-block size-3 shrink-0 rounded-sm" style={{ background: q.swatch }} />
                <span className="text-sm">
                  <span className="font-semibold text-foam">{q.title}</span>{" "}
                  <span className="text-mist">
                    ({mine} of ours{theirs ? `, ${theirs} AI ${theirs === 1 ? "suggestion" : "suggestions"}` : ""}
                    {fromYou ? `, ${fromYou} asked directly` : ""})
                  </span>
                  <span className="mt-0.5 block text-mist-hi">{q.meaning}</span>
                </span>
              </li>
            );
          })}
        </ul>
          <p className="mt-3 text-xs text-mist">The regions split at {SPLIT} on both axes: a suggested threshold, not a validated boundary.</p>
        </details>
      )}
        </div>
        <div className="min-w-0 xl:pt-5">
          <AskPanel session={session} boxOf={(a, b) => quadrantOf(a, b).title} />
        </div>
      </div>
      <p className="min-h-5 text-sm text-foam" aria-live="polite">
        {askFocus ? (
          <>
            <span className="font-semibold">{askFocus.name}</span> (asked {askFocus.by}): <span className="dt-num">{askFocus.nx}</span> across, <span className="dt-num">{askFocus.sy}</span> up: <span className="font-semibold">{quadrantOf(askFocus.nx, askFocus.sy).title}</span>. Closest product: {askFocus.nearest}.
          </>
        ) : focus ? (
          <>
            <span className="font-semibold">{focus.idea.name}</span>: <span className="dt-num">{focus.nx}</span> across, <span className="dt-num">{focus.sy}</span> up: <span className="font-semibold">{quadrantOf(focus.nx, focus.sy).title}</span>. Closest product: {focus.nearest}.
          </>
        ) : (
          <span className="text-mist">Hover or select a dot.</span>
        )}
      </p>
      {uncovered.length > 0 && (
        <p className="text-sm text-mist-hi">
          {uncovered.length} {uncovered.length === 1 ? "idea is" : "ideas are"} not on the chart ({uncovered.map((i) => i.name).join(", ")}): {NO_SHELF_LABEL}
        </p>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-mist-hi">Show as a table</summary>
        <table className="mt-2 w-full max-w-[720px] text-left">
          <thead>
            <tr className="text-xs text-mist">
              <th className="py-1 pr-3 font-normal">Idea</th>
              <th className="py-1 pr-3 font-normal">From AIs</th>
              <th className="py-1 pr-3 font-normal">From the shelf</th>
              <th className="py-1 pr-3 font-normal">Box</th>
              <th className="py-1 font-normal">Closest product</th>
            </tr>
          </thead>
          <tbody>
            {[...dots].sort((a, b) => a.sy - b.sy).map((d) => (
              <tr key={d.idea.id} className="border-t border-line">
                <td className="py-1 pr-3 text-foam">
                  {d.idea.name}
                  {d.idea.set === "baseline" && <span className="text-mist"> (what any AI suggests)</span>}
                </td>
                <td className="dt-num py-1 pr-3">{d.nx}</td>
                <td className="dt-num py-1 pr-3">{d.sy}</td>
                <td className="py-1 pr-3">{quadrantOf(d.nx, d.sy).title}</td>
                <td className="py-1 text-mist-hi">{d.nearest}</td>
              </tr>
            ))}
            {[...asked].sort((a, b) => a.sy - b.sy).map((a) => (
              <tr key={a.key} className="border-t border-line">
                <td className="py-1 pr-3 text-foam">
                  {a.name}
                  <span className="text-mist"> (asked {a.by})</span>
                </td>
                <td className="dt-num py-1 pr-3">{a.nx}</td>
                <td className="dt-num py-1 pr-3">{a.sy}</td>
                <td className="py-1 pr-3">{quadrantOf(a.nx, a.sy).title}</td>
                <td className="py-1 text-mist-hi">{a.nearest}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="text-xs text-mist">
        {shelf.measured_on ? `Sample run: numbers copied from the measurement of ${checkedOn(shelf.measured_on)} (${shelf.engine}); the embedding engine is not running.` : `Measured with ${shelf.engine}.`} Products hand-checked; each one shows its own “checked on” date.
      </p>
    </section>
  );
}

/** One line at the top of the Ideas page: where the ideas landed against real products, with a jump to the chart. */
export function ShelfSummary({ session }: { session: TankSession }) {
  const pts = session.shelf?.points;
  if (!pts) return null;
  const range = (set: "baseline" | "platform") => {
    const xs = session.ideas.filter((i) => (set === "baseline" ? i.set === "baseline" : i.set !== "baseline")).map((i) => pts[i.id]?.index).filter((v): v is number => v != null);
    return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
  };
  const ours = range("platform");
  const obvious = range("baseline");
  if (!ours) return null;
  const num = (v: number) => <span className="dt-num font-semibold">{v}</span>;
  const span = (r: number[]) => (r[0] === r[1] ? num(r[0]) : <>{num(r[0])} to {num(r[1])}</>);
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-cyan/30 bg-cyan-soft px-3 py-2 text-[15px] text-foam">
      <span>
        <span className="font-semibold">Against real products:</span> your ideas sit {span(ours)} from the closest thing on sale
        {obvious ? (
          <>
            , what any AI suggests sits {span(obvious)}
          </>
        ) : null}
        . <span className="text-mist">20 = as close as two rival products.</span>
      </span>
      <a href="#shelf-chart" className="font-medium text-cyan underline-offset-2 hover:underline">
        See the chart ↓
      </a>
    </p>
  );
}
