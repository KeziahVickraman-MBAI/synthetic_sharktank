"use client";
// The controls around the Prototype viewer: the look (the finished product, or the one-piece
// print), "Break down by parts" with how far apart, putting dragged parts back, and the card
// for the part someone clicked. Also the hook that fetches the model taken apart.
import { useEffect, useState } from "react";
import { Boxes, Combine, RotateCcw, X } from "lucide-react";
import { FINISH_WORDS, partFinish } from "@/lib/tank/finish";
import type { ShapeProgram } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import type { ViewerLook, ViewerParts } from "../three/Viewer";
import { EngineOffError, fetchParts } from "./files";
import { meaning, sentence, sizeOf } from "./PartsList";

type PartsState = { key: string; parts: ViewerParts | null; problem: string | null };

/** The shown model taken apart, for the given program and slider values. Null while loading or when the engine cannot do it. */
export function useParts(program: ShapeProgram | null, values: Record<string, number> | null): { parts: ViewerParts | null; loading: boolean; problem: string | null } {
  const key = program && values ? JSON.stringify([program.parts, values]) : "";
  const [state, setState] = useState<PartsState>({ key: "", parts: null, problem: null });
  useEffect(() => {
    if (!program || !values) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      fetchParts(program, values, stop.signal)
        .then((p) => setState({ key, parts: { key: p.hash, program, pieces: p.pieces }, problem: null }))
        .catch((e: Error) => {
          if (stop.signal.aborted) return;
          setState({ key, parts: null, problem: e instanceof EngineOffError ? "Start the 3D engine to see the finished look and take the model apart." : `This model could not be taken apart: ${e.message}` });
        });
    }, 120);
    return () => {
      clearTimeout(t);
      stop.abort();
    };
    // `key` stands for program and values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const mine = state.key === key;
  return { parts: mine ? state.parts : null, loading: !!key && !mine, problem: mine ? state.problem : null };
}

export function ViewToolbar({
  look,
  onLook,
  breakdown,
  onBreakdown,
  spread,
  onSpread,
  onRegroup,
  ready,
  loading,
  problem,
}: {
  look: ViewerLook;
  onLook: (look: ViewerLook) => void;
  breakdown: boolean;
  onBreakdown: (on: boolean) => void;
  spread: number;
  onSpread: (v: number) => void;
  onRegroup: () => void;
  ready: boolean;
  loading: boolean;
  problem: string | null;
}) {
  // Drawn over the viewer's top corners (and its foot while taken apart), so the model gets the room.
  return (
    <>
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
        <div role="radiogroup" aria-label="How to show the model" className="pointer-events-auto inline-flex rounded-lg border border-line bg-ocean/95 p-1 shadow-sm backdrop-blur">
          {(
            [
              ["product", "Finished product"],
              ["print", "For printing"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={look === id}
              onClick={() => onLook(id)}
              className={cn("min-h-9 rounded-md px-3 text-sm font-medium transition-colors duration-150", look === id ? "bg-navy text-foam shadow-sm ring-1 ring-line-strong" : "text-mist-hi hover:bg-navy/60 hover:text-foam")}
            >
              {label}
            </button>
          ))}
        </div>
        <Button variant="secondary" size="sm" aria-pressed={breakdown} className="pointer-events-auto shadow-sm" onClick={() => onBreakdown(!breakdown)} disabled={!ready && !breakdown} title={!ready ? (problem ?? (loading ? "Taking the model apart…" : undefined)) : undefined}>
          {breakdown ? <Combine aria-hidden /> : <Boxes aria-hidden />}
          {breakdown ? "Put it back together" : "Break down by parts"}
        </Button>
        {!ready && !breakdown && problem && <p className="pointer-events-auto w-full rounded-md bg-navy/90 px-2 py-1 text-xs text-mist">{problem}</p>}
      </div>
      {breakdown && ready && (
        <div className="absolute right-32 bottom-3 left-3 z-10 flex max-w-[520px] flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-navy/95 px-3 py-2 shadow-sm backdrop-blur">
          <div className="flex min-w-[180px] flex-1 items-center gap-3">
            <span id="spread-label" className="shrink-0 text-sm text-mist-hi">
              How far apart
            </span>
            <Slider aria-labelledby="spread-label" min={0.15} max={1.6} step={0.05} value={[spread]} onValueChange={([v]) => onSpread(v)} className="flex-1" />
          </div>
          <Button variant="ghost" size="sm" onClick={onRegroup}>
            <RotateCcw aria-hidden />
            Put dragged parts back
          </Button>
          <p className="w-full text-xs text-mist">Drag a part to move it. Click one to read what it does.</p>
        </div>
      )}
    </>
  );
}

/** The card for the part someone clicked on the model. */
export function PartCard({ program, values, part, onClose }: { program: ShapeProgram; values: Record<string, number>; part: number; onClose: () => void }) {
  const p = program.parts[part];
  if (!p) return null;
  const finish = partFinish(p);
  return (
    <div role="status" className="absolute top-16 left-3 z-10 max-w-[min(300px,calc(100%-24px))] rounded-xl border border-line bg-navy/95 p-4 shadow-lg backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-semibold text-foam">{sentence(p.name)}</p>
          <p className="text-xs text-mist">
            {FINISH_WORDS[finish === "hole" ? "shell" : finish]}
            {p.op === "cut" ? " (fills an opening)" : ""}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-m-1 grid size-8 shrink-0 place-items-center rounded-md text-mist hover:bg-ocean hover:text-foam">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <p className="mt-2 text-sm text-mist-hi">{meaning(p)}</p>
      <p className="dt-num mt-1 text-xs text-mist">{sizeOf(p, values)}</p>
    </div>
  );
}
