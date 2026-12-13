"use client";
// Novelty × practicality: our engine (blue dots) against plain AI (purple diamonds). "Plain AI" is every
// answer a model gave when simply asked: the obvious answers per industry and the direct chat answers
// from "Compare with AI chat". Two groups only, so the comparison reads at a glance.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { chatPoints, chatVersusIdeas, matrixRows } from "@/lib/tank/practicality";
import { askModelLabel, shortlist, type Idea, type TankSession } from "@/lib/tank/types";
import { MAX_SHORTLIST } from "@/lib/tank/actions";
import { ASK_COLOR } from "./AskPanel";
import ModelCredits from "./ModelCredits";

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
      ? `On average, our engine’s ideas sit ${gap} points further from the obvious answer than plain AI chat.`
      : gap > -10
        ? "Our engine’s ideas sit about as far from the obvious answer as plain AI chat. Shuffle or augment to push them further."
        : `Plain AI chat sits ${-gap} points further out than our engine here. Shuffle or augment to push them further.`;
  return (
    <div className="space-y-2 rounded-lg border border-line p-3" aria-label="Novelty against a direct AI chat">
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <dt className="text-xs text-mist">Our engine, mean novelty</dt>
          <dd className="dt-num text-2xl font-semibold" style={{ color: IDEA_COLOR }}>
            {v.ideas} <span className="text-xs font-normal text-mist">({v.n_ideas} ideas)</span>
          </dd>
        </div>
        {v.by_model.map((m) => (
          <div key={m.model}>
            <dt className="text-xs text-mist">Plain AI: {askModelLabel(m.model)} chat{m.served && <span className="dt-num"> ({m.served})</span>}, mean novelty</dt>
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

/** Chart size (the SVG viewBox), and where a 0–100 value sits on it. */
const W = 720, H = 455;
const x = (n: number) => 64 + n * 6;
const y = (n: number) => 390 - n * 3.3;
const short = (n: string) => (n.length > 24 ? `${n.slice(0, 23)}…` : n);

interface Label { key: string; cx: number; cy: number; text: string; color: string }
interface Placed extends Label { lx: number; ly: number; anchor: "start" | "end" }
/**
 * Name labels for the picked-out points, placed so they do not run into each other: to the right of
 * the point if there is room, else to the left, else nudged up or down a line.
 */
export function placeLabels(labels: Label[]): Placed[] {
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const box = (lx: number, ly: number, anchor: "start" | "end", w: number) => ({ x0: anchor === "start" ? lx : lx - w, x1: anchor === "start" ? lx + w : lx, y0: ly - 12, y1: ly + 4 });
  const hits = (b: ReturnType<typeof box>) => b.x0 < 60 || b.x1 > W - 4 || boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  return labels.map((l) => {
    const w = l.text.length * 6.9 + 4;
    const tries: [number, number, "start" | "end"][] = [];
    for (const dy of [0, -16, 16, -32, 32]) tries.push([l.cx + 15, l.cy + 4 + dy, "start"], [l.cx - 15, l.cy + 4 + dy, "end"]);
    const pick = tries.find(([lx, ly, a]) => !hits(box(lx, ly, a, w))) ?? tries[l.cx > 520 ? 1 : 0];
    boxes.push(box(pick[0], pick[1], pick[2], w));
    return { ...l, lx: pick[0], ly: pick[1], anchor: pick[2] };
  });
}

type Hover = { id: string; pinned: boolean } | null;

/**
 * `highlightRun`: a direct AI chat run to pick out ("See where this places on the map"): bigger, pulsing, named.
 * `onSelect` / `onKeep`: the chart becomes a place to choose from. Hover (or focus) a point for its
 * card; click it to pin the card, then keep the idea or open it.
 */
export default function PracticalityMatrix({ session, onSelect, onKeep, isKeeping, highlightRun = null }: { session: TankSession; onSelect?: (idea: Idea) => void; onKeep?: (idea: Idea) => void; isKeeping?: (id: string) => boolean; highlightRun?: string | null }) {
  const marker = useId().replaceAll(":", "");
  const rows = matrixRows(session);
  const chat = chatPoints(session);
  const waiting = chat.filter(c => c.practicality === null);
  const lit = (c: (typeof chat)[number]) => c.run === highlightRun;
  const interactive = !!(onSelect || onKeep);
  const keptCount = shortlist(session).length;

  const [hover, setHover] = useState<Hover>(null);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => { if (closing.current) clearTimeout(closing.current); closing.current = null; };
  const show = (id: string) => { cancelClose(); setHover((h) => (h?.pinned && h.id !== id ? h : { id, pinned: h?.pinned && h.id === id ? true : false })); };
  const leave = () => { cancelClose(); closing.current = setTimeout(() => setHover((h) => (h?.pinned ? h : null)), 180); };
  const pin = (id: string) => { cancelClose(); setHover((h) => (h?.pinned && h.id === id ? null : { id, pinned: true })); };
  useEffect(() => () => cancelClose(), []);
  useEffect(() => {
    if (!hover?.pinned) return;
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setHover(null); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [hover?.pinned]);
  const onKey = (id: string) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pin(id); } };

  const placedIdeas = rows.filter(r => r.novelty !== null && r.practicality !== null);
  const placedChat = chat.filter(c => c.practicality !== null);
  const plainRows = placedIdeas.filter(r => r.idea.set === "baseline");
  const engineRows = placedIdeas.filter(r => r.idea.set !== "baseline");
  const keptRows = placedIdeas.filter(r => r.idea.shortlisted && r.idea.set !== "baseline");
  const litChat = placedChat.filter(lit);
  const labels = placeLabels([
    ...keptRows.map(r => ({ key: `kept-${r.idea.id}`, cx: x(r.novelty!), cy: y(r.practicality!), text: short(r.idea.name), color: IDEA_COLOR })),
    ...litChat.map(c => ({ key: `chat-${c.key}`, cx: x(c.novelty), cy: y(c.practicality!), text: short(c.name), color: ASK_COLOR })),
  ]);

  // The point the card is for.
  const activeRow = hover && placedIdeas.find(r => r.idea.id === hover.id);
  const activeChat = hover && !activeRow ? placedChat.find(c => `chat:${c.key}` === hover.id) : null;
  const at = activeRow ? { cx: x(activeRow.novelty!), cy: y(activeRow.practicality!) } : activeChat ? { cx: x(activeChat.novelty), cy: y(activeChat.practicality!) } : null;
  const below = !!at && at.cy < 170;

  return <section aria-labelledby={`${marker}-title`} className="space-y-4 rounded-xl border border-line bg-navy p-4 sm:p-6 print:break-inside-avoid">
    <header><h2 id={`${marker}-title`} className="text-xl font-semibold">Novelty × practicality</h2><p className="mt-1 text-sm text-mist">Our engine against plain AI. Across: further from the obvious answer. Up: easier to deliver within your brief.{interactive && " Point at a dot to see the idea; click it to keep it or open it."}</p></header>
    <ChatSummary session={session} />
    <p className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm"><span className="font-semibold" style={{ color: IDEA_COLOR }}>● Our engine</span><span className="font-semibold" style={{ color: ASK_COLOR }}>◆ Plain AI, asked directly</span><span className="text-xs text-mist">Ringed and named: ideas you kept{litChat.length > 0 ? " and the chat answer you picked out" : ""}</span>{placedIdeas.some(r => r.shark !== null) && <span className="text-xs text-mist">○ AI estimate → ● Shark score</span>}</p>
    <ModelCredits session={session} />
    {waiting.length > 0 && <p role="status" className="text-sm" style={{ color: ASK_COLOR }}>Placing {waiting.length} direct AI chat answer{waiting.length === 1 ? "" : "s"} on the chart: the practicality estimate takes a few seconds.</p>}
    <p className="workspace-chart-hint phone-app-hide text-xs text-mist sm:hidden">Swipe the chart to see both sides, or read the positions below.</p>
    <div className="practicality-scroll overflow-x-auto print:overflow-visible"><div className="relative min-w-[600px] print:min-w-0">
    <svg viewBox={`0 0 ${W} ${H}`} role={interactive ? "group" : "img"} aria-labelledby={`${marker}-title ${marker}-desc`} className="w-full" onPointerDown={(e) => { if (e.target === e.currentTarget) setHover(null); }}>
      <desc id={`${marker}-desc`}>Novelty and practicality from 0 to 100. Boundaries at 50 are navigation guides, not validated pass marks. An arrow shows the change from the AI estimate to the Shark score. Blue dots are our engine’s ideas; purple diamonds are plain AI answers. Every value is also listed below.</desc>
      <defs><marker id={`${marker}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill={IDEA_COLOR} /></marker></defs>
      <g onPointerDown={() => setHover(null)}>
        <rect x="64" y="60" width="300" height="165" fill="#eef3fa" /><rect x="364" y="60" width="300" height="165" fill="#e9f4ed" />
        <rect x="64" y="225" width="300" height="165" fill="#f4f4f3" /><rect x="364" y="225" width="300" height="165" fill="#fff4de" />
      </g>
      <g fontSize="13" fontWeight="600" fill="#384052" pointerEvents="none"><text x="76" y="82">Safe bet</text><text x="652" y="82" textAnchor="end">Build this</text><text x="76" y="378">Skip</text><text x="652" y="378" textAnchor="end">Moonshot: worth showcasing</text></g>
      <path d="M364 60V390M64 225H664" stroke="#b9c3d2" strokeDasharray="5 5" pointerEvents="none" />
      {[0,25,50,75,100].map(n => <g key={n} fontSize="11" fill="#646b78"><text x={x(n)} y="412" textAnchor="middle">{n}</text><text x="52" y={y(n)+4} textAnchor="end">{n}</text></g>)}
      <text x="364" y="443" textAnchor="middle" fontSize="12" fill="#384052">Novelty →</text><text transform="translate(18 225) rotate(-90)" textAnchor="middle" fontSize="12" fill="#384052">Practicality →</text>
      {/* The chat answers first, so your ideas are drawn on top where they overlap. */}
      <g pointerEvents="none">
      {plainRows.map(r => <path key={r.idea.id} data-kind="plain" d={diamond(x(r.novelty!), y(r.practicality!), hover?.id === r.idea.id ? 8 : 6)} fill={ASK_COLOR} stroke="white" strokeWidth="2"><title>{`Plain AI: ${r.idea.name}: novelty ${r.novelty}, practicality ${r.practicality} (${r.label})`}</title></path>)}
      {placedChat.filter(c => !lit(c)).map(c => <path key={c.key} d={diamond(x(c.novelty), y(c.practicality!))} fill={ASK_COLOR} stroke="white" strokeWidth="2"><title>{`${askModelLabel(c.model)} chat: ${c.name}: novelty ${c.novelty}, practicality ${c.practicality} (AI estimate)`}</title></path>)}
      {engineRows.map(r => <g key={r.idea.id}>
        {r.shark !== null && r.estimate && <><line x1={x(r.novelty!)} y1={y(r.estimate.score)} x2={x(r.novelty!)} y2={y(r.shark)} stroke={IDEA_COLOR} strokeWidth="2" markerEnd={r.shark !== r.estimate.score ? `url(#${marker}-arrow)` : undefined} /><circle cx={x(r.novelty!)} cy={y(r.estimate.score)} r="6" fill="white" stroke={IDEA_COLOR} strokeWidth="2" /></>}
        <circle cx={x(r.novelty!)} cy={y(r.practicality!)} r={hover?.id === r.idea.id ? 8 : 6} fill={IDEA_COLOR} stroke="white" strokeWidth="2"><title>{`${r.idea.name}: novelty ${r.novelty}, practicality ${r.practicality} (${r.label}); ${r.box}`}</title></circle>
      </g>)}
      {/* The ideas you kept: the same pick-out as a chat run (larger, pulsing, named), drawn on top. */}
      {keptRows.map(r => {
        const cx = x(r.novelty!), cy = y(r.practicality!);
        return <g key={`kept-${r.idea.id}`} data-highlight="kept">
          <circle cx={cx} cy={cy} r="16" fill="none" stroke={IDEA_COLOR} strokeWidth="2" className="origin-center [transform-box:fill-box] motion-safe:animate-ping" />
          <circle cx={cx} cy={cy} r="9" fill={IDEA_COLOR} stroke="white" strokeWidth="2.5"><title>{`Kept: ${r.idea.name}: novelty ${r.novelty}, practicality ${r.practicality} (${r.label}); ${r.box}`}</title></circle>
        </g>;
      })}
      {/* The run picked with "See where this places on the map": on top, larger, pulsing and named. */}
      {litChat.map(c => {
        const cx = x(c.novelty), cy = y(c.practicality!);
        return <g key={c.key} data-highlight="chat">
          <circle cx={cx} cy={cy} r="16" fill="none" stroke={ASK_COLOR} strokeWidth="2" className="origin-center [transform-box:fill-box] motion-safe:animate-ping" />
          <path d={diamond(cx, cy, 10)} fill={ASK_COLOR} stroke="white" strokeWidth="2.5"><title>{`${askModelLabel(c.model)} chat: ${c.name}: novelty ${c.novelty}, practicality ${c.practicality} (AI estimate)`}</title></path>
        </g>;
      })}
      {labels.map(l => <text key={l.key} x={l.lx} y={l.ly} textAnchor={l.anchor} fontSize="12" fontWeight="600" fill={l.color} stroke="white" strokeWidth="3" paintOrder="stroke">{l.text}</text>)}
      </g>
      {/* Hit areas, on top of everything: a 14-unit circle per point, reachable by keyboard too. */}
      {interactive && <g>
        {placedChat.map(c => <circle key={`hit-${c.key}`} data-hit="chat" cx={x(c.novelty)} cy={y(c.practicality!)} r="14" fill="transparent" className="cursor-pointer outline-none focus-visible:stroke-violet-600 focus-visible:[stroke-width:2]" tabIndex={0} role="button" aria-label={`${askModelLabel(c.model)} chat answer: ${c.name}. Novelty ${c.novelty}, practicality ${c.practicality}.`} onPointerEnter={() => show(`chat:${c.key}`)} onPointerLeave={leave} onFocus={() => show(`chat:${c.key}`)} onBlur={leave} onClick={() => pin(`chat:${c.key}`)} onKeyDown={onKey(`chat:${c.key}`)} />)}
        {placedIdeas.map(r => <circle key={`hit-${r.idea.id}`} data-hit="idea" cx={x(r.novelty!)} cy={y(r.practicality!)} r="14" fill="transparent" className="cursor-pointer outline-none focus-visible:stroke-[#2458d9] focus-visible:[stroke-width:2]" tabIndex={0} role="button" aria-label={`${r.idea.set === "baseline" ? "Plain AI answer" : r.idea.shortlisted ? "Kept idea" : "Your idea"}: ${r.idea.name}. Novelty ${r.novelty}, practicality ${r.practicality}. ${r.box ?? ""}`} onPointerEnter={() => show(r.idea.id)} onPointerLeave={leave} onFocus={() => show(r.idea.id)} onBlur={leave} onClick={() => pin(r.idea.id)} onKeyDown={onKey(r.idea.id)} />)}
      </g>}
    </svg>
    {at && (activeRow || activeChat) && <div
      role={hover?.pinned ? "dialog" : "tooltip"}
      aria-label={activeRow ? activeRow.idea.name : activeChat!.name}
      className="absolute z-10 w-64 rounded-lg border border-line-strong bg-navy p-3 text-sm shadow-lg"
      style={{ left: `${(at.cx / W) * 100}%`, top: `${(at.cy / H) * 100}%`, transform: `translate(${at.cx > 560 ? "-90%" : at.cx < 160 ? "-10%" : "-50%"}, ${below ? "18px" : "calc(-100% - 18px)"})` }}
      onPointerEnter={cancelClose}
      onPointerLeave={leave}
    >
      {activeRow ? <>
        <p className="text-xs" style={{ color: activeRow.idea.set === "baseline" ? ASK_COLOR : IDEA_COLOR }}>{activeRow.idea.set === "baseline" ? "◆ Plain AI answer" : activeRow.idea.shortlisted ? "★ Kept idea" : "Your idea"}</p>
        <p className="font-semibold text-foam">{activeRow.idea.name}</p>
        <p className="mt-1 line-clamp-3 text-xs text-mist-hi">{activeRow.idea.pitch}</p>
        <p className="mt-2 text-xs text-mist">Novelty <span className="dt-num text-foam">{activeRow.novelty}</span> · {activeRow.label} <span className="dt-num text-foam">{activeRow.practicality}</span>{activeRow.box ? ` · ${activeRow.box}` : ""}</p>
        {(onKeep || onSelect) && <div className="mt-3 flex flex-wrap gap-2">
          {onKeep && activeRow.idea.set !== "baseline" && (() => {
            const kept = !!activeRow.idea.shortlisted;
            const full = !kept && keptCount >= MAX_SHORTLIST;
            const busy = isKeeping?.(activeRow.idea.id) ?? false;
            return <button type="button" disabled={full || busy} onClick={() => onKeep(activeRow.idea)} className="inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50" style={{ background: IDEA_COLOR }} title={full ? `You can keep ${MAX_SHORTLIST} ideas. Take one out of Kept first.` : undefined}>
              {busy ? "Saving…" : kept ? "★ Kept · remove" : full ? `Kept ${MAX_SHORTLIST} of ${MAX_SHORTLIST}` : "☆ Keep idea"}
            </button>;
          })()}
          {onSelect && <button type="button" onClick={() => { onSelect(activeRow.idea); setHover(null); }} className="inline-flex min-h-10 items-center rounded-md border border-line-strong px-3 text-sm text-foam hover:bg-ocean">Open details</button>}
        </div>}
      </> : <>
        <p className="text-xs" style={{ color: ASK_COLOR }}>◆ Plain AI: {askModelLabel(activeChat!.model)} chat answer</p>
        <p className="font-semibold text-foam">{activeChat!.name}</p>
        <p className="mt-2 text-xs text-mist">Novelty <span className="dt-num text-foam">{activeChat!.novelty}</span> · AI estimate <span className="dt-num text-foam">{activeChat!.practicality}</span></p>
        {activeChat!.reason && <p className="mt-1 text-xs text-mist">{activeChat!.reason}</p>}
      </>}
      {hover?.pinned && <button type="button" onClick={() => setHover(null)} className="absolute right-1.5 top-1 min-h-8 min-w-8 text-mist hover:text-foam" aria-label="Close">×</button>}
    </div>}
    </div></div>
    <p className="text-xs text-mist">AI estimates consider budget, size and build limits; our engine’s ideas and plain AI’s answers are scored by the same model in the same batch. Shark score = average viability and feasibility × 10. The 50-point boundaries are guides, not proof an idea should be built or discarded.{session.mode === "demo" && " Sample mode: estimates, chat answers and Shark verdicts are scripted."}</p>
    <details className="group rounded-lg border border-line px-4">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm [&::-webkit-details-marker]:hidden">
      <span><span className="font-semibold text-foam">Detailed report</span> <span className="text-mist">· every idea&apos;s novelty, AI estimate and reasoning ({rows.length} ideas{chat.length ? `, ${chat.length} chat answers` : ""})</span></span>
      <span className="shrink-0 text-cyan"><span className="group-open:hidden">Show</span><span className="hidden group-open:inline">Hide</span></span>
    </summary>
    <div className="space-y-3 pb-4">
    <h3 className="text-sm font-semibold">All ideas and positions</h3>
    <ul className="workspace-stack grid gap-x-6 text-sm sm:grid-cols-2">{rows.map(r => <li key={r.idea.id} className="border-t border-line py-2">
      {onSelect ? <button className="min-h-11 text-left font-semibold text-cyan underline underline-offset-4" onClick={() => onSelect(r.idea)}>{r.idea.name}</button> : <strong>{r.idea.name}</strong>}
      <p className="text-mist-hi">{r.idea.set === "baseline" ? "Plain AI · " : ""}Novelty {r.novelty ?? "pending"} · {r.label}: {r.practicality === null ? "pending" : `${r.practicality}/100`}{r.box ? ` · ${r.box}` : ""}</p>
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
    </div>
    </details>
  </section>;
}
