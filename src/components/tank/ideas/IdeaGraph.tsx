"use client";
// The ideas as a graph: the brief in the centre, four industries around it, and each industry's
// three ideas and its obvious answer branching outward. Below 768px the same nodes are a list
// grouped by industry. Positions are percentages of the canvas, so the graph scales with the page.
import { Shuffle, Star } from "lucide-react";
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

export interface GraphProps {
  session: TankSession;
  industries: Industry[];
  selectedId: string | null;
  onSelect: (idea: Idea) => void;
  onShuffleIdeas: (industry: Industry) => void;
  /** The id of the industry whose ideas are being shuffled now, if any. */
  shuffling: string | null;
  /** Something is in flight: the shuffle buttons wait. */
  working: boolean;
}

const ROWS = 4; // three ideas and the obvious answer
const SLOT = 100 / (ROWS * 2); // each side of the canvas holds two industries, so eight rows
const IDEA_X = { left: 10.5, right: 89.5 };
const IDEA_EDGE = { left: 20.5, right: 79.5 }; // the inner edge of an idea node, where its line arrives
const INDUSTRY_X = { left: 33, right: 67 };

/** Where industry k sits: 0 top left, 1 top right, 2 bottom left, 3 bottom right. */
const place = (k: number) => ({ side: k % 2 === 0 ? ("left" as const) : ("right" as const), top: k < 2 });
const industryY = (k: number) => (place(k).top ? 25 : 75);
const ideaY = (k: number, row: number) => (place(k).top ? 0 : 50) + SLOT * (row + 0.5);
const curve = (x1: number, y1: number, x2: number, y2: number) => `M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;

/** One idea as a node: thumbnail, name, novelty number and a small model mark. The obvious answer is grey and dashed. */
function IdeaNode({ idea, session, selected, onSelect }: { idea: Idea; session: TankSession; selected: boolean; onSelect: (idea: Idea) => void }) {
  const obvious = idea.set === "baseline";
  const index = session.novelty?.points[idea.id]?.index;
  const body = (
    <button
      type="button"
      onClick={() => onSelect(idea)}
      aria-pressed={selected}
      className={cn(
        "flex min-h-16 w-full items-center gap-2.5 rounded-xl border bg-navy p-2 text-left transition-colors duration-200 hover:border-line-strong",
        obvious ? "border-dashed border-line-strong" : "border-line",
        selected && "border-solid border-foam ring-1 ring-foam hover:border-foam",
        // No 3D model is built for an idea until it is kept: its thumbnail stays still.
        !idea.shortlisted && "[&_.dt-sonar-ring]:hidden",
      )}
    >
      <IdeaThumb idea={idea} size={44} className={obvious ? "opacity-70" : undefined} />
      <span className="min-w-0 flex-1">
        <span className={cn("line-clamp-2 text-sm leading-tight font-semibold break-words", obvious ? "text-faded" : "text-foam")}>{idea.name}</span>
        <span className="mt-1 flex items-center gap-2 text-xs text-mist">
          <NoveltyBadge index={index} />
          {obvious ? (
            <span className="truncate text-faded">What any AI suggests</span>
          ) : (
            <>
              <ModelMark provider={idea.provider} size={14} className="text-mist" />
              {idea.shortlisted && (
                <span className="inline-flex items-center gap-1 font-medium text-foam">
                  <Star className="size-3 fill-current" aria-hidden />
                  Kept
                </span>
              )}
            </>
          )}
        </span>
      </span>
    </button>
  );
  return obvious ? body : <NoveltyGlow index={index} className="rounded-xl hover:opacity-100 focus-within:opacity-100">{body}</NoveltyGlow>;
}

function IndustryHead({ industry, onShuffleIdeas, shuffling, working, className, style }: { industry: Industry; onShuffleIdeas: (industry: Industry) => void; shuffling: boolean; working: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={cn("rounded-xl border border-line-strong bg-ocean p-3", className)} style={style}>
      <p className="flex items-center gap-2 text-sm leading-tight font-semibold text-foam" title={industry.description}>
        <IndustryIcon name={industry.icon} className="size-5 shrink-0" />
        {industry.name}
      </p>
      <Button size="sm" variant="ghost" className="mt-1 -ml-2" disabled={working} onClick={() => onShuffleIdeas(industry)}>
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

export default function IdeaGraph({ session, industries, selectedId, onSelect, onShuffleIdeas, shuffling, working }: GraphProps) {
  const challenge = session.brief?.challenge ?? "";
  return (
    <>
      {/* ---------- 768px and wider: the graph ---------- */}
      <div className="hidden overflow-x-auto md:block">
      <div className="relative h-[800px] min-w-[920px]" role="group" aria-label="Ideas grouped by industry">
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {industries.map((industry, k) => {
            const { side } = place(k);
            return (
              <g key={industry.id} fill="none" strokeWidth={1.25}>
                <path d={curve(50, 50, INDUSTRY_X[side], industryY(k))} className="stroke-line-strong" vectorEffect="non-scaling-stroke" />
                {nodesOf(session, industry).map((idea, row) => (
                  <path
                    key={idea.id}
                    d={curve(INDUSTRY_X[side], industryY(k), IDEA_EDGE[side], ideaY(k, row))}
                    className="stroke-line-strong"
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
          const { side } = place(k);
          return (
            <div key={industry.id}>
              <IndustryHead
                industry={industry}
                onShuffleIdeas={onShuffleIdeas}
                shuffling={shuffling === industry.id}
                working={working}
                className="absolute w-[16%] -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${INDUSTRY_X[side]}%`, top: `${industryY(k)}%` }}
              />
              {nodesOf(session, industry).map((idea, row) => (
                <div key={idea.id} className="absolute w-[20%] -translate-x-1/2 -translate-y-1/2" style={{ left: `${IDEA_X[side]}%`, top: `${ideaY(k, row)}%` }}>
                  <IdeaNode idea={idea} session={session} selected={selectedId === idea.id} onSelect={onSelect} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
      </div>

      {/* ---------- narrower than 768px: a list grouped by industry ---------- */}
      <div className="space-y-8 md:hidden">
        {industries.map((industry) => (
          <section key={industry.id} aria-label={industry.name} className="space-y-2">
            <IndustryHead industry={industry} onShuffleIdeas={onShuffleIdeas} shuffling={shuffling === industry.id} working={working} />
            <ul className="space-y-2 border-l border-line-strong pl-3">
              {nodesOf(session, industry).map((idea) => (
                <li key={idea.id}>
                  <IdeaNode idea={idea} session={session} selected={selectedId === idea.id} onSelect={onSelect} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
