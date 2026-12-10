"use client";
// What a product looks like, on hover (or keyboard focus) over an idea's card: its rendered 3D
// model once one is built, "Building its 3D model" while it is being made, and in any case the
// pitch, the form the model described, the materials and the rough size. Shown in a layer above
// the page (a portal), placed beside the card and kept inside the window, so the graph never
// clips it. It stays open while the pointer is on it, and Escape closes it. No model calls.
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Idea } from "@/lib/tank/types";
import { dimsText } from "@/lib/tank/ideas";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { Ping } from "@/components/ui/sonar";

const WIDTH = 296;
const GAP = 10;
const EDGE = 8;

export function IdeaPeek({ idea, anchor, building, id, onEnter, onLeave }: { idea: Idea; anchor: HTMLElement; building: boolean; id: string; onEnter: () => void; onLeave: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // Beside the card, on whichever side has room; vertically centred on it, kept inside the window.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = anchor.getBoundingClientRect();
    const h = el.offsetHeight;
    const right = r.right + GAP;
    const left = right + WIDTH <= window.innerWidth - EDGE ? right : Math.max(EDGE, r.left - GAP - WIDTH);
    const top = Math.min(Math.max(EDGE, r.top + r.height / 2 - h / 2), Math.max(EDGE, window.innerHeight - h - EDGE));
    setPos({ left, top });
  }, [anchor, idea.model3d?.hash, building]);

  const hash = idea.model3d?.hash ?? null;
  const materials = (idea.materials ?? []).slice(0, 3).join(", ");
  const size = idea.dimensions ? dimsText(idea) : "";
  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      className="fixed z-[60] rounded-xl border border-line-strong bg-navy p-3 text-left shadow-xl"
      style={{ width: WIDTH, left: pos?.left ?? -9999, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }}
    >
      {hash ? (
        <div className="grid place-items-center rounded-lg bg-ocean">
          <IdeaThumb idea={idea} size={200} className="border-0 bg-transparent" />
        </div>
      ) : building ? (
        <div className="grid h-32 place-items-center rounded-lg bg-ocean text-sm text-mist">
          <span className="flex items-center gap-2">
            <Ping className="text-cyan" /> Building its 3D model…
          </span>
        </div>
      ) : null}
      <p className={hash || building ? "mt-3 font-semibold text-foam" : "font-semibold text-foam"}>{idea.name}</p>
      {idea.pitch && <p className="mt-1 text-sm text-mist-hi">{idea.pitch}</p>}
      {idea.form && (
        <p className="mt-2 text-sm text-mist-hi">
          <span className="font-medium text-foam">What it looks like: </span>
          {idea.form}
        </p>
      )}
      {(materials || size) && <p className="mt-2 text-xs text-mist">{[materials, size].filter(Boolean).join(" · ")}</p>}
      {!hash && !building && idea.set !== "baseline" && (
        <p className="mt-2 border-t border-line pt-2 text-xs text-mist">
          {idea.shortlisted ? "Kept. Its 3D model is built on the Prototype stage." : "Star it to keep it for the Prototype: its 3D model starts building straight away."}
        </p>
      )}
    </div>,
    document.body,
  );
}
