// The picture the whole product is about: a faded cluster (what every model says when asked
// plainly) and a bright spread (what the platform pushes them to). An illustration, not data.
// Markers follow DESIGN.md: circle = Claude, square = GPT, triangle = open-weight. Glow = novelty.

type Shape = "circle" | "square" | "triangle";

const BASELINE: [number, number, Shape][] = [
  [118, 402, "circle"], [142, 384, "square"], [131, 428, "triangle"], [160, 410, "circle"], [104, 380, "square"],
  [152, 440, "triangle"], [176, 392, "square"], [124, 356, "circle"], [168, 432, "triangle"],
];

// x, y, shape, glow 0..1, label, float delay (s)
const PLATFORM: [number, number, Shape, number, string, number][] = [
  [318, 330, "circle", 0.75, "Tilt Keel Pot", 0],
  [468, 372, "square", 0.55, "Barnacle Pods", -3],
  [392, 420, "triangle", 0.2, "Semaphore Pot", -5],
  [236, 236, "circle", 0.6, "Sundial Saucer", -2],
  [520, 250, "square", 0.8, "Herb Abacus", -6],
  [286, 452, "triangle", 0, "Honeycomb Sill", -1],
];

// Branches grown in the Idea Tree: from a seed, upwards, like kelp.
const GROWN: [number, number, Shape, number, string, number, string][] = [
  [356, 196, "circle", 0.85, "Twin Keel Planter", -4, "M318 330 C 300 280, 372 250, 356 196"],
  [452, 122, "square", 1, "Gimbal Herb Cradle", -7, "M318 330 C 372 280, 470 210, 452 122"],
  [548, 142, "square", 0.9, "Chime Pods", -2.5, "M468 372 C 520 320, 500 220, 548 142"],
];

function Marker({ shape, r, className }: { shape: Shape; r: number; className?: string }) {
  if (shape === "circle") return <circle r={r} className={className} />;
  if (shape === "square") return <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={r * 0.3} className={className} />;
  return <path d={`M0 ${-r * 1.15} L${r * 1.1} ${r * 0.85} H${-r * 1.1} Z`} className={className} />;
}

function Node({ x, y, shape, glow, label, delay, r = 8 }: { x: number; y: number; shape: Shape; glow: number; label: string; delay: number; r?: number }) {
  const bright = glow > 0;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="dt-float" style={{ animationDelay: `${delay}s`, animationDuration: `${8 + (Math.abs(delay) % 4)}s` }}>
        {bright && <circle r={r * (3.4 + glow * 3.6)} fill="url(#scene-glow)" opacity={0.45 + glow * 0.55} />}
        <Marker shape={shape} r={r} className={bright ? "fill-cyan" : "fill-foam/80"} />
        <text x={r + 10} y={4} className={bright ? "fill-foam" : "fill-mist-hi"} fontSize="13" fontFamily="var(--font-sans)" fontWeight={500}>
          {label}
        </text>
      </g>
    </g>
  );
}

export default function DivergenceScene({ className }: { className?: string }) {
  return (
    <figure className={className}>
      <svg viewBox="52 96 612 414" className="h-auto w-full overflow-visible" role="img" aria-label="Illustration: baseline ideas from three models sit in one tight, faded cluster. Platform ideas are spread far apart and glow. Three branches grow upwards from two of them.">
        <defs>
          <radialGradient id="scene-glow">
            <stop offset="0%" stopColor="#3ef2e0" stopOpacity="0.7" />
            <stop offset="38%" stopColor="#3ef2e0" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#3ef2e0" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="scene-depth">
            <stop offset="0%" stopColor="#12305c" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#12305c" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="scene-kelp" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#12305c" />
            <stop offset="100%" stopColor="#3ef2e0" stopOpacity="0.7" />
          </linearGradient>
        </defs>

        {/* Depth behind the spread: ocean blue, not glow (glow is reserved for novelty). */}
        <ellipse cx="410" cy="290" rx="300" ry="210" fill="url(#scene-depth)" />

        {/* The baseline: one tight cluster, faded. */}
        <ellipse cx="140" cy="402" rx="78" ry="68" fill="none" className="stroke-faded" strokeOpacity="0.75" strokeDasharray="3 6" />
        {BASELINE.map(([x, y, shape], i) => (
          <g key={i} transform={`translate(${x} ${y})`} opacity="0.6">
            <Marker shape={shape} r={7} className="fill-faded" />
          </g>
        ))}
        <text x="140" y="494" textAnchor="middle" className="fill-faded" fontSize="12" fontFamily="var(--font-mono)" letterSpacing="1.5">
          BASELINE · THE AVERAGE
        </text>

        {/* Branches growing from the seeds. */}
        {GROWN.map((g) => (
          <path key={g[4]} d={g[6]} fill="none" stroke="url(#scene-kelp)" strokeWidth="2" strokeLinecap="round" />
        ))}

        {PLATFORM.map(([x, y, shape, glow, label, delay]) => (
          <Node key={label} x={x} y={y} shape={shape} glow={glow} label={label} delay={delay} />
        ))}
        {GROWN.map(([x, y, shape, glow, label, delay]) => (
          <Node key={label} x={x} y={y} shape={shape} glow={glow} label={label} delay={delay} r={9} />
        ))}

        <text x="560" y="494" textAnchor="end" className="fill-mist" fontSize="12" fontFamily="var(--font-mono)" letterSpacing="1.5">
          PLATFORM · THE SPREAD
        </text>
      </svg>
      <figcaption className="sr-only">Glow marks distance from the average. The further an idea sits from the baseline cluster, the brighter it glows.</figcaption>
    </figure>
  );
}
