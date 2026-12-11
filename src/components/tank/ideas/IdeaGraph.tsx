"use client";
// The ideas as a graph: the brief in the centre, the industries around it (one to six), and each industry's
// three ideas and its obvious answer branching outward. Below 768px the same nodes are a list
// grouped by industry. Positions are percentages of the canvas, so the graph scales with the page;
// below its minimum width it scrolls sideways inside its own frame, never the page. The caller
// passes only the industries the filter shows, so the layout reflows with no empty branches.
import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Minus, Shuffle, Star } from "lucide-react";
import type { Industry } from "../../../../config/tank/industries";
import type { Idea, TankSession } from "@/lib/tank/types";
import { industryIdeas, obviousIdea } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { ModelMark } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NoveltyBadge, NoveltyGlow } from "@/components/ui/novelty";
import { Ping } from "@/components/ui/sonar";
import { IndustryIcon } from "./icons";
import { industryStyle } from "./industryColor";
import { IdeaPeek } from "./IdeaPeek";

export interface GraphProps extends NodeActions {
  session: TankSession;
  industries: Industry[];
  selectedId: string | null;
  onSelect: (idea: Idea) => void;
  onShuffleIdeas: (industry: Industry) => void;
  /** The minus on an industry. It asks first; nothing is removed here. */
  onRemove: (industry: Industry) => void;
  /** False when only one industry is left: at least one must stay. */
  canRemove: boolean;
  /** The id of the industry whose ideas are being shuffled now, if any. */
  shuffling: string | null;
  /** Something is in flight: the shuffle buttons wait. */
  working: boolean;
}

const ROWS = 4; // three ideas and the obvious answer
// Height of one row of nodes, so the canvas grows with the number of industries on a side. A card is
// at most ~130px: the picture beside a two-line name (the obvious answer adds its label), a two-line
// pitch and the novelty row.
const ROW_PX = 144;
const IDEA_W = 22; // width of an idea node, % of the canvas
const IDEA_X = { left: 11.5, right: 88.5 };
const IDEA_EDGE = { left: 22.5, right: 77.5 }; // the inner edge of an idea node, where its line arrives
const INDUSTRY_X = { left: 33, right: 67 };

/**
 * Where industry k sits. Industries alternate left, right, left ... and stack down their side, each
 * in an equal band of the canvas: with n industries a side holds up to ceil(n / 2) bands.
 */
const place = (k: number, n: number) => {
  const side = k % 2 === 0 ? ("left" as const) : ("right" as const);
  const bands = Math.ceil((n - (side === "left" ? 0 : 1)) / 2); // how many industries share this side
  return { side, band: Math.floor(k / 2), bands };
};
const industryY = (k: number, n: number) => {
  const p = place(k, n);
  return ((p.band + 0.5) * 100) / p.bands;
};
const ideaY = (k: number, n: number, row: number) => {
  const p = place(k, n);
  const height = 100 / p.bands;
  return p.band * height + (height / ROWS) * (row + 0.5);
};
/** Tall enough that two bands of four rows each keep the old 800px, and one band is never cramped. */
const canvasHeight = (n: number) => Math.max(ROWS * ROW_PX + 60, Math.ceil(n / 2) * ROWS * ROW_PX);
const curve = (x1: number, y1: number, x2: number, y2: number) => `M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;

/** What a card can do besides opening the idea: the star (keep it for the Prototype) and the hover preview. */
export interface NodeActions {
  /** The star on the card. Absent: no star (the obvious answers never have one). */
  onKeep?: (idea: Idea) => void;
  /** The keep or take-out for this idea is in flight. */
  isKeeping?: (id: string) => boolean;
  /** Its 3D model is being written or built. */
  isBuilding?: (id: string) => boolean;
}

const OPEN_MS = 280; // a pointer passing over a card does not open the preview
const CLOSE_MS = 160; // time to move from the card onto the preview

/**
 * One idea as a node: thumbnail, name, the pitch in two lines, the labelled novelty number and a small
 * model mark. The obvious answer is grey and dashed, and says so. A star keeps the idea for the
 * Prototype; resting on the card shows the product. Everything else is in the side panel.
 */
export function IdeaNode({ idea, session, selected, onSelect, onKeep, isKeeping, isBuilding }: { idea: Idea; session: TankSession; selected: boolean; onSelect: (idea: Idea) => void } & NodeActions) {
  const obvious = idea.set === "baseline";
  const index = session.novelty?.points[idea.id]?.index;
  const shelfIndex = session.shelf?.points[idea.id]?.index;
  const keeping = isKeeping?.(idea.id) ?? false;
  const building = isBuilding?.(idea.id) ?? false;
  const star = !obvious && !!onKeep;
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const timer = useRef<number | null>(null);
  const [peek, setPeek] = useState(false);
  const later = (open: boolean, ms: number) => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPeek(open), ms);
  };
  const stay = () => timer.current && window.clearTimeout(timer.current);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);
  const peekId = `peek-${idea.id}`;

  const body = (
    <div
      ref={setHost}
      className="relative"
      onPointerEnter={() => later(true, OPEN_MS)}
      onPointerLeave={() => later(false, CLOSE_MS)}
      onFocus={() => later(true, OPEN_MS)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) later(false, 0);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && peek) {
          stay();
          setPeek(false);
        }
      }}
    >
      <button
        type="button"
        onClick={() => onSelect(idea)}
        aria-pressed={selected}
        aria-describedby={peek ? peekId : undefined}
        className={cn(
          "relative block min-h-16 w-full rounded-xl border bg-navy p-2 pl-3 text-left transition-colors duration-200 hover:border-line-strong",
          obvious ? "border-dashed border-line-strong" : "border-line",
          selected && "border-solid border-foam ring-1 ring-foam hover:border-foam",
          // No 3D model is built for an idea until it is kept: its thumbnail stays still.
          !idea.shortlisted && "[&_.dt-sonar-ring]:hidden",
        )}
      >
        {/* The industry's colour as a stripe down the left edge (the industry is named on the map beside it). */}
        <span aria-hidden className={cn("absolute inset-y-2 left-0 w-1 rounded-r-full bg-[var(--ind,transparent)]", obvious && "opacity-50")} />
        {/* The picture and the name on one line (leaving room for the star), then the pitch and the novelty under both. */}
        <span className={cn("flex items-center gap-2.5", star && "pr-10")}>
          <IdeaThumb idea={idea} size={40} className={cn("shrink-0", obvious && "opacity-70")} />
          <span className="min-w-0 flex-1">
            {obvious && <span className="block text-[13px] leading-tight font-medium text-faded">What any AI suggests</span>}
            <span className={cn("line-clamp-2 text-sm leading-tight font-semibold break-words", obvious ? "text-faded" : "text-foam")}>{idea.name}</span>
          </span>
        </span>
        <span className="block min-w-0">
          {idea.pitch && <span className="mt-1.5 line-clamp-2 text-sm leading-snug break-words text-mist-hi">{idea.pitch}</span>}
          <span className="mt-1 flex items-center gap-2 text-[13px] text-mist">
            <span className="inline-flex items-baseline gap-1">
              <span aria-hidden>Novelty</span>
              <NoveltyBadge index={index} />
            </span>
            {shelfIndex != null && (
              <span className="inline-flex items-baseline gap-1" title="Distance from the closest product on sale, out of 100 (20 = as close as two rival products)">
                <span aria-hidden>Shelf</span>
                <span className="dt-num text-sm font-semibold text-foam">{shelfIndex}</span>
                <span className="sr-only">: distance from the closest product on sale, out of 100.</span>
              </span>
            )}
            {!obvious && (
              <>
                <ModelMark provider={idea.provider} size={14} className="text-mist" />
                {building ? (
                  <span className="inline-flex items-center gap-1 text-mist">
                    <Ping className="text-cyan" /> 3D
                  </span>
                ) : (
                  idea.shortlisted && <span className="font-medium text-foam">Kept</span>
                )}
              </>
            )}
          </span>
        </span>
      </button>
      {star && (
        <button
          type="button"
          onClick={() => onKeep!(idea)}
          disabled={keeping}
          aria-pressed={idea.shortlisted}
          aria-label={idea.shortlisted ? `${idea.name} is kept for the Prototype. Take it out` : `Keep ${idea.name} for the Prototype`}
          title={idea.shortlisted ? "Kept for the Prototype. Click to take it out" : "Keep for the Prototype"}
          className={cn(
            "absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-lg transition-colors duration-200 disabled:opacity-50",
            idea.shortlisted ? "text-cyan hover:bg-ocean" : "text-mist hover:bg-ocean hover:text-foam",
          )}
        >
          {keeping ? <Ping className="text-cyan" /> : <Star className={cn("size-[18px]", idea.shortlisted && "fill-current")} aria-hidden />}
        </button>
      )}
      {peek && host && <IdeaPeek idea={idea} anchor={host} building={building} id={peekId} onEnter={stay} onLeave={() => later(false, CLOSE_MS)} />}
    </div>
  );
  return obvious ? body : <NoveltyGlow index={index} className="rounded-xl hover:opacity-100 focus-within:opacity-100">{body}</NoveltyGlow>;
}

function IndustryHead({ industry, onShuffleIdeas, onRemove, canRemove, shuffling, working, className, style }: { industry: Industry; onShuffleIdeas: (industry: Industry) => void; onRemove: (industry: Industry) => void; canRemove: boolean; shuffling: boolean; working: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={cn("relative rounded-xl border border-l-4 border-line-strong border-l-[var(--ind)] bg-[var(--ind-soft)] p-3 pr-12", className)} style={style}>
      <p className="flex items-center gap-2 text-sm leading-tight font-semibold text-foam" title={industry.description}>
        <IndustryIcon name={industry.icon} className="size-5 shrink-0 text-[var(--ind)]" />
        {industry.name}
      </p>
      <Button
        size="icon"
        variant="ghost"
        className="absolute top-0.5 right-0.5"
        disabled={working || !canRemove}
        onClick={() => onRemove(industry)}
        aria-label={`Remove ${industry.name}`}
        title={canRemove ? `Remove ${industry.name}` : "Keep at least one industry"}
      >
        <Minus aria-hidden />
      </Button>
      <Button size="sm" variant="ghost" className="mt-1 -ml-2 min-h-11" disabled={working} onClick={() => onShuffleIdeas(industry)}>
        {shuffling ? <Ping /> : <Shuffle aria-hidden />}
        {shuffling ? "Shuffling" : "Shuffle ideas"}
      </Button>
    </div>
  );
}

/** An industry's nodes in screen order: its ideas, then its obvious answer. */
const nodesOf = (s: TankSession, industry: Industry): Idea[] => {
  const obvious = obviousIdea(s, industry.id);
  return [...industryIdeas(s, industry.id).slice(0, ROWS - 1), ...(obvious ? [obvious] : [])];
};

export default function IdeaGraph({ session, industries, selectedId, onSelect, onShuffleIdeas, onRemove, canRemove, shuffling, working, onKeep, isKeeping, isBuilding }: GraphProps) {
  const actions: NodeActions = { onKeep, isKeeping, isBuilding };
  const challenge = session.brief?.challenge ?? "";
  const n = industries.length;
  // When the window is narrower than the map, the map scrolls inside its frame: say so, and let the
  // keyboard focus the frame so the arrow keys scroll it.
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    if (!frame) return;
    const check = () => setOverflow(frame.scrollWidth > frame.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(frame);
    return () => ro.disconnect();
  }, [frame]);
  return (
    <>
      {/* ---------- 768px and wider: the graph ---------- */}
      <div className="hidden md:block">
      {overflow && (
        <p className="mb-2 flex items-center gap-2 text-sm text-mist">
          <ArrowLeftRight className="size-4 shrink-0" aria-hidden />
          The map is wider than the window. Scroll sideways inside it, or focus it and use the arrow keys.
        </p>
      )}
      <div
        ref={setFrame}
        className={cn("overflow-x-auto", overflow && "rounded-xl border border-line")}
        tabIndex={overflow ? 0 : undefined}
        role={overflow ? "region" : undefined}
        aria-label={overflow ? "Idea map, scrolls sideways" : undefined}
      >
      <div className="relative min-w-[1040px]" style={{ height: canvasHeight(n) }} role="group" aria-label="Ideas grouped by industry">
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {industries.map((industry, k) => {
            const { side } = place(k, n);
            return (
              <g key={industry.id} fill="none" strokeWidth={1.5} style={industryStyle(session, industry.id)}>
                <path d={curve(50, 50, INDUSTRY_X[side], industryY(k, n))} className="stroke-[var(--ind)] opacity-60" vectorEffect="non-scaling-stroke" />
                {nodesOf(session, industry).map((idea, row) => (
                  <path
                    key={idea.id}
                    d={curve(INDUSTRY_X[side], industryY(k, n), IDEA_EDGE[side], ideaY(k, n, row))}
                    className="stroke-[var(--ind)] opacity-60"
                    strokeDasharray={idea.set === "baseline" ? "4 4" : undefined}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
            );
          })}
        </svg>

        <div className="absolute top-1/2 left-1/2 w-[15%] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-foam bg-navy p-3">
          <p className="dt-label">Your brief</p>
          <p className="mt-1 line-clamp-6 text-sm leading-snug text-foam" title={challenge}>
            {challenge}
          </p>
        </div>

        {industries.map((industry, k) => {
          const { side } = place(k, n);
          return (
            <div key={industry.id} style={industryStyle(session, industry.id)}>
              <IndustryHead
                industry={industry}
                onShuffleIdeas={onShuffleIdeas}
                onRemove={onRemove}
                canRemove={canRemove}
                shuffling={shuffling === industry.id}
                working={working}
                className="absolute w-[16%] -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${INDUSTRY_X[side]}%`, top: `${industryY(k, n)}%` }}
              />
              {nodesOf(session, industry).map((idea, row) => (
                <div key={idea.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${IDEA_X[side]}%`, top: `${ideaY(k, n, row)}%`, width: `${IDEA_W}%` }}>
                  <IdeaNode idea={idea} session={session} selected={selectedId === idea.id} onSelect={onSelect} {...actions} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
      </div>
      </div>

      {/* ---------- narrower than 768px: a list grouped by industry ---------- */}
      <div className="space-y-8 md:hidden">
        {industries.map((industry) => (
          <section key={industry.id} aria-label={industry.name} className="space-y-2" style={industryStyle(session, industry.id)}>
            <IndustryHead industry={industry} onShuffleIdeas={onShuffleIdeas} onRemove={onRemove} canRemove={canRemove} shuffling={shuffling === industry.id} working={working} />
            <ul className="space-y-2 border-l-2 border-[var(--ind)] pl-3">
              {nodesOf(session, industry).map((idea) => (
                <li key={idea.id}>
                  <IdeaNode idea={idea} session={session} selected={selectedId === idea.id} onSelect={onSelect} {...actions} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
