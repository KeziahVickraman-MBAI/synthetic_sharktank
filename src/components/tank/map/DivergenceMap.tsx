"use client";
// The map of Stage 4: every idea around the centre of the baseline ideas.
// Distance from the centre is the measured distance, so the rings can be read like a ruler.
// Colours come from the design tokens (CSS variables). Meaning never rests on colour alone:
// baseline = hollow marker, platform = filled marker; the model is the marker's shape.
import { useEffect, useMemo, useRef, useState } from "react";
import type { NoveltyDetail } from "@/lib/tank/novelty";
import { PROVIDERS, providerInfo, type TankSession } from "@/lib/tank/types";
import { ModelMark } from "@/components/ui/badge";
import { FADE_TO, GLOW_FROM, NOVELTY_WORDS, noveltyTone } from "@/components/ui/novelty";
import { fmtDist, fmtTimes, KIND_LABEL, layoutMap, type MapPoint } from "./mapModel";

const INK = "var(--color-foam)";
const MUTED = "var(--color-mist)";
const ACCENT = "var(--color-cyan)";
const SURFACE = "var(--color-abyss)";
const R = 6; // marker radius, px
const HIT = 13; // pointer target radius, px

function Shape({ shape, r, ...props }: { shape: "circle" | "square" | "triangle"; r: number } & React.SVGProps<SVGPathElement>) {
  const d =
    shape === "circle"
      ? `M${-r} 0 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`
      : shape === "square"
        ? `M${-r * 0.9} ${-r * 0.9} h${r * 1.8} v${r * 1.8} h${-r * 1.8} Z`
        : `M0 ${-r * 1.15} L${r * 1.1} ${r * 0.85} H${-r * 1.1} Z`;
  return <path d={d} {...props} />;
}

export default function DivergenceMap({ session, novelty, selectedId, onSelect }: { session: TankSession; novelty: NoveltyDetail; selectedId: string | null; onSelect: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver((entries) => setWidth(Math.round(entries[0].contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const layout = useMemo(() => layoutMap(session, novelty), [session, novelty]);
  const height = Math.max(300, Math.min(520, Math.round(width * 0.7)));
  const wide = width >= 560;

  // Fit everything (the ideas and the first ring) into the box, same scale both ways.
  const view = useMemo(() => {
    const xs = layout.points.map((p) => p.px);
    const ys = layout.points.map((p) => p.py);
    const reach = layout.exact ? Math.max(1, layout.baselineEdge) : 0;
    const minX = Math.min(-reach, ...xs);
    const maxX = Math.max(reach, ...xs);
    const minY = Math.min(-reach, ...ys);
    const maxY = Math.max(reach, ...ys);
    const pad = { l: 28, r: wide ? 120 : 28, t: 28, b: 28 };
    const scale = Math.min((width - pad.l - pad.r) / Math.max(maxX - minX, 1e-6), (height - pad.t - pad.b) / Math.max(maxY - minY, 1e-6));
    const ox = pad.l + (width - pad.l - pad.r - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = pad.t + (height - pad.t - pad.b - (maxY - minY) * scale) / 2 + maxY * scale;
    return { scale, x: (px: number) => ox + px * scale, y: (py: number) => oy - py * scale };
  }, [layout, width, height, wide]);

  const placed = useMemo(() => layout.points.map((p) => ({ ...p, sx: view.x(p.px), sy: view.y(p.py) })), [layout, view]);
  const byId = useMemo(() => new Map(placed.map((p) => [p.idea.id, p])), [placed]);

  // Name only a few ideas on the chart: the most novel ones, plus the one in hand. The table has them all.
  const labels = useMemo(() => {
    const wanted = new Set<string>();
    for (const id of [selectedId, activeId]) if (id) wanted.add(id);
    if (wide) for (const p of [...placed].filter((p) => p.kind !== "baseline").sort((a, b) => b.point.index - a.point.index).slice(0, 6)) wanted.add(p.idea.id);
    const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const out: { id: string; x: number; y: number; anchor: "start" | "end"; text: string }[] = [];
    for (const id of wanted) {
      const p = byId.get(id);
      if (!p) continue;
      const w = p.idea.name.length * 6.6 + 6;
      const left = p.sx + R + 6 + w > width - 4;
      const x0 = left ? p.sx - R - 6 - w : p.sx + R + 6;
      const rect = { x0, y0: p.sy - 8, x1: x0 + w, y1: p.sy + 8 };
      const forced = id === selectedId || id === activeId;
      const clash = taken.some((t) => rect.x0 < t.x1 && rect.x1 > t.x0 && rect.y0 < t.y1 && rect.y1 > t.y0) || placed.some((q) => q.idea.id !== id && q.sx > rect.x0 - R && q.sx < rect.x1 + R && q.sy > rect.y0 - R && q.sy < rect.y1 + R);
      if (clash && !forced) continue;
      taken.push(rect);
      out.push({ id, x: left ? p.sx - R - 6 : p.sx + R + 6, y: p.sy + 4, anchor: left ? "end" : "start", text: p.idea.name });
    }
    return out;
  }, [placed, byId, selectedId, activeId, wide, width]);

  const fill = (p: MapPoint) => {
    if (p.kind === "baseline") return SURFACE; // hollow
    const tone = noveltyTone(p.point.index);
    return tone === "glow" ? ACCENT : tone === "faded" ? MUTED : INK;
  };
  const describe = (p: MapPoint) =>
    `${p.idea.name}. ${providerInfo(p.idea.provider).label}, ${KIND_LABEL[p.kind].toLowerCase()}. Novelty index ${p.point.index} of 100. ${fmtDist(p.point.dist)} from the baseline centre${p.ratio !== null ? `, ${fmtTimes(p.ratio)} a typical baseline idea` : ""}. Rarity rank ${p.point.rank} of ${novelty.n}.`;

  const active = activeId ? byId.get(activeId) : null;
  const cx = view.x(0);
  const cy = view.y(0);

  return (
    <figure className="m-0">
      <div ref={box} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="group" aria-label={`Map of ${novelty.n} ideas around the centre of the baseline ideas`} aria-describedby="map-caption" className="block">
            {/* Rings: one typical baseline distance apart. */}
            {layout.rings.map((r) => {
              // The label sits on the ring, at the first of four places that is inside the picture.
              const spot = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(([ux, uy]) => ({ x: cx + ux * r * view.scale, y: cy + uy * r * view.scale })).find((at) => at.x > 16 && at.x < width - 16 && at.y > 12 && at.y < height - 10);
              return (
                <g key={r}>
                  <circle cx={cx} cy={cy} r={r * view.scale} fill="none" stroke={MUTED} strokeOpacity={0.35} strokeWidth={1} />
                  {spot && (
                    <text x={spot.x} y={spot.y + 4} textAnchor="middle" fontSize={11} fill={MUTED} stroke={SURFACE} strokeWidth={4} paintOrder="stroke" style={{ fontFamily: "var(--font-mono)" }}>
                      {r}×
                    </text>
                  )}
                </g>
              );
            })}
            {/* The edge of the baseline cluster, and its centre. */}
            {layout.exact && layout.baselineEdge > 0 && <circle cx={cx} cy={cy} r={layout.baselineEdge * view.scale + R + 4} fill="none" stroke={MUTED} strokeWidth={1.25} strokeDasharray="4 5" />}
            <path d={`M${cx - 5} ${cy} H${cx + 5} M${cx} ${cy - 5} V${cy + 5}`} stroke={MUTED} strokeWidth={1.5} />
            {/* Ideas grown in the tree, joined to their parents. */}
            {placed.flatMap((p) =>
              p.idea.parents.map((parentId) => {
                const from = byId.get(parentId);
                return from ? <line key={`${parentId}-${p.idea.id}`} x1={from.sx} y1={from.sy} x2={p.sx} y2={p.sy} stroke={MUTED} strokeOpacity={0.7} strokeWidth={1} /> : null;
              }),
            )}
            {placed.map((p) => {
              const chosen = p.idea.id === selectedId;
              const hot = p.idea.id === activeId;
              return (
                <g
                  key={p.idea.id}
                  transform={`translate(${p.sx} ${p.sy})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={chosen}
                  aria-label={describe(p)}
                  className="cursor-pointer outline-none"
                  onClick={() => onSelect(p.idea.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(p.idea.id);
                    }
                  }}
                  onPointerEnter={() => setActiveId(p.idea.id)}
                  onPointerLeave={() => setActiveId((id) => (id === p.idea.id ? null : id))}
                  onFocus={() => setActiveId(p.idea.id)}
                  onBlur={() => setActiveId((id) => (id === p.idea.id ? null : id))}
                >
                  <circle r={HIT} fill="transparent" />
                  {(chosen || hot) && <circle r={R + 5} fill="none" stroke={hot ? ACCENT : INK} strokeWidth={2} />}
                  {p.kind === "baseline" ? (
                    <Shape shape={providerInfo(p.idea.provider).shape} r={R - 0.5} fill={SURFACE} stroke={MUTED} strokeWidth={1.75} />
                  ) : (
                    <Shape shape={providerInfo(p.idea.provider).shape} r={R} fill={fill(p)} stroke={SURFACE} strokeWidth={2} paintOrder="stroke" />
                  )}
                </g>
              );
            })}
            {labels.map((l) => (
              <text key={l.id} x={l.x} y={l.y} textAnchor={l.anchor} fontSize={12} fill={INK} stroke={SURFACE} strokeWidth={3} paintOrder="stroke" pointerEvents="none">
                {l.text}
              </text>
            ))}
          </svg>
        )}
        {active && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 w-56 rounded-lg border border-line bg-navy px-3 py-2 text-sm text-foam"
            style={{ left: Math.max(4, Math.min(width - 228, active.sx - 112)), top: active.sy < 150 ? active.sy + 18 : active.sy - 18, transform: active.sy < 150 ? undefined : "translateY(-100%)" }}
          >
            <p className="font-medium">{active.idea.name}</p>
            <p className="text-xs text-mist">
              {providerInfo(active.idea.provider).label} · {KIND_LABEL[active.kind]}
            </p>
            <p className="mt-1">
              <span className="dt-num font-semibold">{active.point.index}</span> <span className="text-mist">novelty index of 100 ({NOVELTY_WORDS[noveltyTone(active.point.index)].toLowerCase()})</span>
            </p>
            <p>
              <span className="dt-num font-semibold">{fmtDist(active.point.dist)}</span> <span className="text-mist">from the baseline centre{active.ratio !== null ? ` (${fmtTimes(active.ratio)} typical)` : ""}</span>
            </p>
            <p>
              <span className="dt-num font-semibold">#{active.point.rank}</span> <span className="text-mist">of {novelty.n} by rarity</span>
            </p>
          </div>
        )}
      </div>

      <figcaption id="map-caption" className="mt-4 space-y-3 text-sm text-mist">
        <p>
          A 2D view of meaning; only distances matter.{" "}
          {layout.exact ? (
            <>
              How far an idea sits from the centre (+) is its measured distance: each ring is one typical baseline distance (<span className="dt-num">{fmtDist(novelty.baseline_radius)}</span>). Which way it sits is an approximation. Ideas at{" "}
              <span className="dt-num">2×</span> or more score <span className="dt-num">{GLOW_FROM}</span> or above; ideas inside <span className="dt-num">1.4×</span> score <span className="dt-num">{FADE_TO}</span> or below.
            </>
          ) : (
            <>The baseline ideas are identical, so there is no typical distance to draw rings with.</>
          )}{" "}
          Every number is in the table below.
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Legend">
          {PROVIDERS.map((p) => (
            <li key={p.id} className="flex items-center gap-1.5">
              <ModelMark provider={p.id} size={16} /> {p.label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden>
              <circle r="5" fill="none" stroke={MUTED} strokeWidth="1.75" />
            </svg>
            Hollow: baseline idea
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden>
              <circle r="5.5" fill={INK} />
            </svg>
            Filled: platform idea
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden>
              <circle r="5.5" fill={ACCENT} />
            </svg>
            Accent: novelty index {GLOW_FROM}+
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="18" height="14" viewBox="-9 -7 18 14" aria-hidden>
              <line x1="-8" y1="4" x2="8" y2="-4" stroke={MUTED} strokeWidth="1" />
            </svg>
            Line: grown from this idea in the tree
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden>
              <circle r="5.5" fill="none" stroke={MUTED} strokeWidth="1.25" strokeDasharray="3 3" />
            </svg>
            Dashed: edge of the baseline ideas
          </li>
        </ul>
      </figcaption>
    </figure>
  );
}
