"use client";
// The tree itself: branch lines in SVG, ideas as buttons laid over them. Seeds sit along the
// bottom and branches rise. Dragging one idea onto another asks to merge them (mouse and pen;
// the panel's "Merge with…" button does the same for keyboard and touch).
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Bot, Layers, PenLine, Scissors, Star, type LucideIcon } from "lucide-react";
import { DRIVER_LABEL } from "@/lib/tank/ideas";
import type { TreeLayout } from "@/lib/tank/treeLayout";
import { providerInfo, type Driver, type Idea, type NoveltyPoint, type ProviderId } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { ModelMark } from "@/components/ui/badge";
import { grow } from "@/components/ui/motion";
import { NOVELTY_WORDS, NoveltyBadge, NoveltyGlow, noveltyTone } from "@/components/ui/novelty";
import { Ping } from "@/components/ui/sonar";

export const DRIVER_ICON: Record<Driver, LucideIcon> = { human: PenLine, model: Bot, rulebreak: Layers };

/** Who drove a branch (icon and words) and which model wrote it. */
export function DriverChip({ idea, className }: { idea: Pick<Idea, "driver" | "provider">; className?: string }) {
  const Icon = DRIVER_ICON[idea.driver];
  const model = providerInfo(idea.provider).label;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-line bg-navy px-2 py-0.5 text-xs whitespace-nowrap text-mist-hi", className)} title={`Driven by: ${DRIVER_LABEL[idea.driver]}. Written by ${model}.`}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {DRIVER_LABEL[idea.driver]}
      <ModelMark provider={idea.provider} size={14} />
      <span className="sr-only">written by {model}</span>
    </span>
  );
}

export interface TreeCanvasProps {
  layout: TreeLayout;
  ideas: Record<string, Idea>;
  points: Record<string, NoveltyPoint> | undefined;
  /** Ideas on a pruned branch. */
  closed: Set<string>;
  /** Placeholders for branches that are still growing: layout id -> the model growing it. */
  ghosts: Record<string, ProviderId>;
  selectedId: string | null;
  zoom: number;
  /** Looking at an earlier step: nothing can be dragged. */
  readOnly: boolean;
  onSelect: (id: string | null) => void;
  onMerge: (dragged: string, target: string) => void;
}

interface Drag {
  id: string;
  x: number;
  y: number;
  over: string | null;
}

export default function TreeCanvas({ layout, ideas, points, closed, ghosts, selectedId, zoom, readOnly, onSelect, onMerge }: TreeCanvasProps) {
  const still = useReducedMotion();
  const world = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; x: number; y: number; dragged: boolean } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const { nodeW, nodeH } = layout.options;

  const toWorld = (clientX: number, clientY: number) => {
    const r = world.current!.getBoundingClientRect();
    return { x: (clientX - r.left) / zoom, y: (clientY - r.top) / zoom };
  };
  const targetAt = (x: number, y: number, self: string) =>
    layout.nodes.find((n) => n.id !== self && ideas[n.id] && !closed.has(n.id) && x >= n.x - 8 && x <= n.x + nodeW + 8 && y >= n.y - 8 && y <= n.y + nodeH + 8)?.id ?? null;

  const ordered = [...layout.nodes].sort((a, b) => a.rank - b.rank);

  return (
    <div
      ref={world}
      className="relative origin-top-left select-none"
      style={{ width: layout.width, height: layout.height, transform: `scale(${zoom})` }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onSelect(null);
      }}
    >
      <svg width={layout.width} height={layout.height} className="pointer-events-none absolute inset-0" aria-hidden>
        <line x1={layout.options.padX / 2} x2={layout.width - layout.options.padX / 2} y1={layout.floorY + 40} y2={layout.floorY + 40} stroke="var(--color-line)" strokeWidth={1} />
        {layout.edges.map((e) => {
          const ghost = !!ghosts[e.to];
          const shut = closed.has(e.to);
          const far = !ghost && !shut && noveltyTone(points?.[e.to]?.index) === "glow";
          const stroke = far ? "var(--color-cyan)" : "var(--color-line-strong)";
          if (ghost || shut) return <path key={e.id} d={e.d} fill="none" stroke={stroke} strokeWidth={2} strokeDasharray="4 6" strokeLinecap="round" />;
          return <motion.path key={e.id} d={e.d} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" variants={grow} initial={still ? false : "hidden"} animate="show" />;
        })}
      </svg>

      {ordered.map((n) => {
        const model = ghosts[n.id];
        if (model)
          return (
            <div key={n.id} className="absolute flex flex-col items-center gap-2 text-center" style={{ left: n.x, top: n.y, width: nodeW, height: nodeH }} role="status">
              <span className="grid size-14 place-items-center rounded-xl border border-dashed border-line-strong bg-navy text-mist">
                <Ping />
              </span>
              <span className="text-xs text-mist">{providerInfo(model).label} is growing this branch</span>
            </div>
          );
        const idea = ideas[n.id];
        if (!idea) return null;
        const index = points?.[n.id]?.index;
        const shut = closed.has(n.id);
        const selected = n.id === selectedId;
        const isTarget = drag?.over === n.id;
        const label = `${idea.name}. Novelty ${index === undefined ? "not measured yet" : `${Math.round(index)} out of 100, ${NOVELTY_WORDS[noveltyTone(index)].toLowerCase()}`}. ${DRIVER_LABEL[idea.driver]}, written by ${providerInfo(idea.provider).label}.${idea.seed ? " Seed." : ""}${idea.shortlisted ? " On the shortlist." : ""}${idea.pruned ? " Pruned." : shut ? " On a pruned branch." : ""}`;
        return (
          <div key={n.id}>
            <button
              type="button"
              data-node-id={n.id}
              aria-pressed={selected}
              aria-label={label}
              draggable={false}
              className={cn(
                "absolute flex touch-manipulation flex-col items-center gap-1 rounded-xl border-2 px-1 pt-1 text-center transition-colors duration-200",
                selected ? "border-foam bg-ocean" : "border-transparent hover:bg-ocean",
                isTarget && "border-dashed border-foam bg-ocean",
                drag?.id === n.id && "opacity-40",
                !readOnly && "cursor-grab",
              )}
              style={{ left: n.x, top: n.y, width: nodeW, height: nodeH }}
              onPointerDown={(e) => {
                if (readOnly || e.button !== 0 || e.pointerType === "touch") return;
                press.current = { id: n.id, x: e.clientX, y: e.clientY, dragged: false };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const p = press.current;
                if (!p || p.id !== n.id) return;
                if (!p.dragged && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
                p.dragged = true;
                const at = toWorld(e.clientX, e.clientY);
                setDrag({ id: n.id, x: at.x, y: at.y, over: targetAt(at.x, at.y, n.id) });
              }}
              onPointerUp={(e) => {
                const p = press.current;
                if (!p?.dragged) {
                  press.current = null;
                  return;
                }
                const at = toWorld(e.clientX, e.clientY);
                const over = targetAt(at.x, at.y, n.id);
                setDrag(null);
                if (over) onMerge(n.id, over);
              }}
              onPointerCancel={() => {
                press.current = null;
                setDrag(null);
              }}
              onClick={() => {
                // A drag ends with a click on the same button: swallow that one.
                if (press.current?.dragged) {
                  press.current = null;
                  return;
                }
                press.current = null;
                onSelect(n.id);
              }}
            >
              <span className={cn("relative", shut && "opacity-40")}>
                <NoveltyGlow index={shut ? null : index} className="rounded-xl">
                  <IdeaThumb idea={idea} size={56} />
                </NoveltyGlow>
                {idea.shortlisted && (
                  <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full border border-line-strong bg-navy text-foam" title="On the shortlist">
                    <Star className="size-3 fill-current" aria-hidden />
                  </span>
                )}
                {idea.pruned && (
                  <span className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center rounded-full border border-line-strong bg-navy text-coral" title="Pruned">
                    <Scissors className="size-3" aria-hidden />
                  </span>
                )}
              </span>
              <span className={cn("line-clamp-2 text-[13px] leading-tight font-semibold", shut ? "text-mist line-through" : "text-foam")}>{idea.name}</span>
              <NoveltyBadge index={index} />
              {isTarget && <span className="absolute -top-6 rounded-md border border-line-strong bg-navy px-2 py-0.5 text-xs whitespace-nowrap text-foam">Release to merge</span>}
            </button>
            <div className="pointer-events-none absolute flex justify-center" style={{ left: n.cx - (nodeW + 20) / 2, top: n.y + nodeH + 6, width: nodeW + 20 }}>
              <DriverChip idea={idea} className={cn(shut && "opacity-50")} />
            </div>
          </div>
        );
      })}

      {drag && ideas[drag.id] && (
        <div className="pointer-events-none absolute z-10 flex items-center gap-2 rounded-xl border border-foam bg-navy px-2 py-1.5" style={{ left: drag.x + 10, top: drag.y + 10 }} aria-hidden>
          <IdeaThumb idea={ideas[drag.id]} size={32} />
          <span className="text-xs font-semibold whitespace-nowrap text-foam">{ideas[drag.id].name}</span>
        </div>
      )}
    </div>
  );
}
