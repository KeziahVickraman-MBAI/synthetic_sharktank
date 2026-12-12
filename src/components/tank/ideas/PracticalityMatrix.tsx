"use client";
// Novelty × practicality, with the direct AI chat answers (Claude or GPT, from "Compare with AI chat")
// on the same chart as purple diamonds, so the gap between your ideas and a plain chat is visible.
import { useId } from "react";
import { chatPoints, chatVersusIdeas, matrixRows } from "@/lib/tank/practicality";
import { askModelLabel, type Idea, type TankSession } from "@/lib/tank/types";
import { ASK_COLOR } from "./AskPanel";

const IDEA_COLOR = "#2458d9";

/** A diamond centred on (cx, cy): the shape the direct AI chat answers have on the Ask panel. */
const diamond = (cx: number, cy: number, r = 7) => `M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`;

/** Your ideas against the direct AI chat, in mean novelty. Says plainly when they are not further out. */
function ChatSummary({ session }: { session: TankSession }) {
  const v = chatVersusIdeas(session);
  if (v.ideas === null) return null;
  if (v.chat === null)
    return (
      <p className="rounded-lg border border-dashed border-line-strong p-3 text-sm text-mist">
        Ask Claude or GPT the same question under &ldquo;Compare with AI chat&rdquo;. Its answers appear on this chart as purple diamonds, so you can see how far your ideas sit from what a direct chat suggests.
      </p>
    );
  const gap = v.ideas - v.chat;
  const verdict =
    gap >= 10
      ? `On average, your ideas sit ${gap} points further from the obvious answer than a direct AI chat’s answers.`
      : gap > -10
        ? "Your ideas sit about as far from the obvious answer as a direct AI chat’s answers. Shuffle or augment to push them further."
        : `A direct AI chat’s answers sit ${-gap} points further out than your ideas here. Shuffle or augment to push them further.`;
  return (
    <div className="space-y-2 rounded-lg border border-line p-3" aria-label="Novelty against a direct AI chat">
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <dt className="text-xs text-mist">Your ideas, mean novelty</dt>
          <dd className="dt-num text-2xl font-semibold" style={{ color: IDEA_COLOR }}>
            {v.ideas} <span className="text-xs font-normal text-mist">({v.n_ideas} ideas)</span>
          </dd>
        </div>
        {v.by_model.map((m) => (
          <div key={m.model}>
            <dt className="text-xs text-mist">{askModelLabel(m.model)} chat{m.served && <span className="dt-num"> ({m.served})</span>}, mean novelty</dt>
            <dd className="dt-num text-2xl font-semibold" style={{ color: ASK_COLOR }}>
              {m.mean} <span className="text-xs font-normal text-mist">({m.n} answers)</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-foam">{verdict}</p>
    </div>
  );
}

/** `highlightRun`: a direct AI chat run to pick out ("See where this places on the map"): bigger, pulsing, named. */
export default function PracticalityMatrix({ session, onSelect, highlightRun = null }: { session: TankSession; onSelect?: (idea: Idea) => void; highlightRun?: string | null }) {
  const marker = useId().replaceAll(":", "");
  const rows = matrixRows(session);
  const chat = chatPoints(session);
  const waiting = chat.filter(c => c.practicality === null);
  const lit = (c: (typeof chat)[number]) => c.run === highlightRun;
  const short = (n: string) => (n.length > 24 ? `${n.slice(0, 23)}…` : n);
  const x = (n: number) => 64 + n * 6;
  const y = (n: number) => 390 - n * 3.3;
  return <section aria-labelledby={`${marker}-title`} className="space-y-4 rounded-xl border border-line bg-navy p-4 sm:p-6 print:break-inside-avoid">
    <header><h2 id={`${marker}-title`} className="text-xl font-semibold">Novelty × practicality</h2><p className="mt-1 text-sm text-mist">Across: further from “What any AI suggests”. Up: easier to deliver within your brief. All ideas stay visible here.</p></header>
    <ChatSummary session={session} />
    <p className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-mist"><span>● Blue: your ideas</span><span className="font-semibold" style={{ color: IDEA_COLOR }}>◉ Pulsing and named: ideas you kept</span><span>● Grey: What any AI suggests</span><span style={{ color: ASK_COLOR }}>◆ Purple: direct AI chat (Claude or GPT)</span><span>○ AI estimate → ● Shark score</span></p>
    {waiting.length > 0 && <p role="status" className="text-sm" style={{ color: ASK_COLOR }}>Placing {waiting.length} direct AI chat answer{waiting.length === 1 ? "" : "s"} on the chart: the practicality estimate takes a few seconds.</p>}
    <p className="workspace-chart-hint text-xs text-mist sm:hidden">Swipe the chart to see both sides, or read the positions below.</p>
    <div className="overflow-x-auto print:overflow-visible"><svg viewBox="0 0 720 455" role="img" aria-labelledby={`${marker}-title ${marker}-desc`} className="w-full min-w-[600px] print:min-w-0">
      <desc id={`${marker}-desc`}>Novelty and practicality from 0 to 100. Boundaries at 50 are navigation guides, not validated pass marks. An arrow shows the change from the AI estimate to the Shark score. Purple diamonds are answers from a direct AI chat. Every value is also listed below.</desc>
      <defs><marker id={`${marker}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill={IDEA_COLOR} /></marker></defs>
      <rect x="64" y="60" width="300" height="165" fill="#eef3fa" /><rect x="364" y="60" width="300" height="165" fill="#e9f4ed" />
      <rect x="64" y="225" width="300" height="165" fill="#f4f4f3" /><rect x="364" y="225" width="300" height="165" fill="#fff4de" />
      <g fontSize="13" fontWeight="600" fill="#384052"><text x="76" y="82">Safe bet</text><text x="652" y="82" textAnchor="end">Build this</text><text x="76" y="378">Skip</text><text x="652" y="378" textAnchor="end">Moonshot: worth showcasing</text></g>
      <path d="M364 60V390M64 225H664" stroke="#b9c3d2" strokeDasharray="5 5" />
      {[0,25,50,75,100].map(n => <g key={n} fontSize="11" fill="#646b78"><text x={x(n)} y="412" textAnchor="middle">{n}</text><text x="52" y={y(n)+4} textAnchor="end">{n}</text></g>)}
      <text x="364" y="443" textAnchor="middle" fontSize="12" fill="#384052">Novelty →</text><text transform="translate(18 225) rotate(-90)" textAnchor="middle" fontSize="12" fill="#384052">Practicality →</text>
      {/* The chat answers first, so your ideas are drawn on top where they overlap. */}
      {chat.filter(c => c.practicality !== null && !lit(c)).map(c => <path key={c.key} d={diamond(x(c.novelty), y(c.practicality!))} fill={ASK_COLOR} stroke="white" strokeWidth="2"><title>{`${askModelLabel(c.model)} chat: ${c.name}: novelty ${c.novelty}, practicality ${c.practicality} (AI estimate)`}</title></path>)}
      {rows.filter(r => r.novelty !== null && r.practicality !== null).map(r => <g key={r.idea.id}>
        {r.shark !== null && r.estimate && <><line x1={x(r.novelty!)} y1={y(r.estimate.score)} x2={x(r.novelty!)} y2={y(r.shark)} stroke={IDEA_COLOR} strokeWidth="2" markerEnd={r.shark !== r.estimate.score ? `url(#${marker}-arrow)` : undefined} /><circle cx={x(r.novelty!)} cy={y(r.estimate.score)} r="6" fill="white" stroke={IDEA_COLOR} strokeWidth="2" /></>}
        <circle cx={x(r.novelty!)} cy={y(r.practicality!)} r="6" fill={r.idea.set === "baseline" ? "#737982" : IDEA_COLOR} stroke="white" strokeWidth="2"><title>{`${r.idea.name}: novelty ${r.novelty}, practicality ${r.practicality} (${r.label}); ${r.box}`}</title></circle>
      </g>)}
      {/* The ideas you kept: the same pick-out as a chat run (larger, pulsing, named), drawn on top. */}
      {rows.filter(r => r.idea.shortlisted && r.idea.set !== "baseline" && r.novelty !== null && r.practicality !== null).map(r => {
        const cx = x(r.novelty!), cy = y(r.practicality!);
        const left = cx > 520;
        return <g key={`kept-${r.idea.id}`} data-highlight="kept">
          <circle cx={cx} cy={cy} r="16" fill="none" stroke={IDEA_COLOR} strokeWidth="2" className="origin-center [transform-box:fill-box] motion-safe:animate-ping" />
          <circle cx={cx} cy={cy} r="9" fill={IDEA_COLOR} stroke="white" strokeWidth="2.5"><title>{`Kept: ${r.idea.name}: novelty ${r.novelty}, practicality ${r.practicality} (${r.label}); ${r.box}`}</title></circle>
          <text x={left ? cx - 15 : cx + 15} y={cy + 4} textAnchor={left ? "end" : "start"} fontSize="12" fontWeight="600" fill={IDEA_COLOR} stroke="white" strokeWidth="3" paintOrder="stroke">{short(r.idea.name)}</text>
        </g>;
      })}
      {/* The run picked with "See where this places on the map": on top, larger, pulsing and named. */}
      {chat.filter(c => c.practicality !== null && lit(c)).map(c => {
        const cx = x(c.novelty), cy = y(c.practicality!);
        const left = cx > 520;
        return <g key={c.key} data-highlight="chat">
          <circle cx={cx} cy={cy} r="16" fill="none" stroke={ASK_COLOR} strokeWidth="2" className="origin-center [transform-box:fill-box] motion-safe:animate-ping" />
          <path d={diamond(cx, cy, 10)} fill={ASK_COLOR} stroke="white" strokeWidth="2.5"><title>{`${askModelLabel(c.model)} chat: ${c.name}: novelty ${c.novelty}, practicality ${c.practicality} (AI estimate)`}</title></path>
          <text x={left ? cx - 15 : cx + 15} y={cy + 4} textAnchor={left ? "end" : "start"} fontSize="12" fontWeight="600" fill={ASK_COLOR} stroke="white" strokeWidth="3" paintOrder="stroke">{short(c.name)}</text>
        </g>;
      })}
    </svg></div>
    <p className="text-xs text-mist">AI estimates consider budget, size and build limits; your ideas and the chat answers are scored by the same model in the same batch. Shark score = average viability and feasibility × 10. The 50-point boundaries are guides, not proof an idea should be built or discarded.{session.mode === "demo" && " Sample mode: estimates, chat answers and Shark verdicts are scripted."}</p>
    <h3 className="text-sm font-semibold">All ideas and positions</h3>
    <ul className="workspace-stack grid gap-x-6 text-sm sm:grid-cols-2">{rows.map(r => <li key={r.idea.id} className="border-t border-line py-2">
      {onSelect ? <button className="min-h-11 text-left font-semibold text-cyan underline underline-offset-4" onClick={() => onSelect(r.idea)}>{r.idea.name}</button> : <strong>{r.idea.name}</strong>}
      <p className="text-mist-hi">{r.idea.set === "baseline" ? "What any AI suggests · " : ""}Novelty {r.novelty ?? "pending"} · {r.label}: {r.practicality === null ? "pending" : `${r.practicality}/100`}{r.box ? ` · ${r.box}` : ""}</p>
      {r.shark !== null && r.estimate && <p className="text-mist">AI estimate {r.estimate.score} → Shark score {r.shark} ({r.shark - r.estimate.score >= 0 ? "+" : ""}{r.shark - r.estimate.score} points).</p>}
      {r.estimate && <p className="mt-1 text-xs text-mist">{r.estimate.reason}</p>}
      {!r.estimate && <p className="text-xs text-mist">AI estimate not available yet. This idea remains eligible for your shortlist.</p>}
    </li>)}</ul>
    {chat.length > 0 && <>
      <h3 className="text-sm font-semibold">Direct AI chat answers</h3>
      <ul className="workspace-stack grid gap-x-6 text-sm sm:grid-cols-2">{chat.map(c => <li key={c.key} className="border-t border-line py-2">
        <strong style={{ color: ASK_COLOR }}>◆ {c.name}</strong>
        <p className="text-mist-hi">{askModelLabel(c.model)} chat · Novelty {c.novelty} · AI estimate: {c.practicality === null ? "pending" : `${c.practicality}/100`}</p>
        {c.reason && <p className="mt-1 text-xs text-mist">{c.reason}</p>}
      </li>)}</ul>
    </>}
  </section>;
}
