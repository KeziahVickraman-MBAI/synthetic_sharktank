// The diagrams of the methodology report (/resources): one per screen of the app, drawn in plain
// markup and SVG so they print, scale and never go stale like screenshots. Numbers in the worked
// examples come from the built-in sample run (src/lib/tank/demo/fixture.ts) or are marked illustrative.
import type { ReactNode } from "react";

export const C = { idea: "#2458d9", obvious: "#737982", chat: "#7c3aed", claude: "#d97757", glm: "#2458d9", kimi: "#0f8a5f", ink: "#262b33", mute: "#5c6472", line: "#dce2ec", soft: "#f1f5fc" } as const;

/** A numbered figure with an anchor (#fig-N), so a question can be answered with "see Figure N". */
export function Figure({ n, title, caption, children }: { n: number; title: string; caption?: ReactNode; children: ReactNode }) {
  return (
    <figure id={`fig-${n}`} className="report-figure scroll-mt-6 rounded-xl border p-4 sm:p-6" style={{ borderColor: C.line, background: "white" }}>
      <p className="text-xs font-semibold uppercase tracking-[.12em]" style={{ color: C.idea }}>Figure {n}</p>
      <p className="mb-4 mt-1 text-lg font-semibold" style={{ color: C.ink }}>{title}</p>
      {children}
      {caption && <figcaption className="mt-4 text-sm" style={{ color: C.mute }}>{caption}</figcaption>}
    </figure>
  );
}

/** "What you see / What happens behind it / If asked": three short columns beside a figure. */
export function ScreenNotes({ see, behind, asked }: { see: ReactNode; behind: ReactNode; asked: ReactNode }) {
  const col = (label: string, body: ReactNode, tone?: string) => (
    <div className="rounded-lg p-4" style={{ background: tone ?? C.soft }}>
      <p className="text-xs font-semibold uppercase tracking-[.1em]" style={{ color: C.mute }}>{label}</p>
      <div className="mt-2 space-y-1.5 text-sm leading-relaxed" style={{ color: C.ink }}>{body}</div>
    </div>
  );
  return <div className="grid gap-3 md:grid-cols-3">{col("What you see", see)}{col("Behind it", behind)}{col("If asked", asked, "#fff7e6")}</div>;
}

const Arrow = () => <span aria-hidden className="hidden self-center text-xl md:block" style={{ color: C.mute }}>→</span>;

// ---------- Figure 1: the journey ----------

/** What each screen produces, in the journey diagram; the screens' names come from src/lib/tank/flow.ts. */
const MAKES: Record<string, { makes: string; tint: string }> = {
  brief: { makes: "A structured brief", tint: "#eef3fa" },
  play: { makes: "A what-if, a persona, distant analogies", tint: "#eef3fa" },
  generate: { makes: "Ideas + the obvious AI answers, on a novelty × practicality map", tint: "#e9f4ed" },
  studio: { makes: "A printable 3D model + design scores", tint: "#fff4de" },
  sharks: { makes: "Four verdicts and a ranked total", tint: "#fde9e7" },
  report: { makes: "A launch plan and the project report", tint: "#f4f4f3" },
};

export function JourneyDiagram({ screens }: { screens: { id: string; title: string }[] }) {
  return (
    <ol className="flex flex-col gap-2 md:flex-row md:items-stretch">
      {screens.map((s, k) => (
        <li key={s.id} className="flex flex-1 gap-2 md:flex-row">
          <a href={`#screen-${k + 1}`} className="flex flex-1 flex-col rounded-lg p-3 hover:outline hover:outline-2" style={{ background: MAKES[s.id]?.tint ?? C.soft, outlineColor: C.idea }}>
            <span className="text-xs font-semibold" style={{ color: C.idea }}>Screen {k + 1}</span>
            <span className="text-base font-semibold" style={{ color: C.ink }}>{s.title}</span>
            <span className="mt-1 text-xs leading-snug" style={{ color: C.mute }}>{MAKES[s.id]?.makes ?? ""}</span>
          </a>
          {k < screens.length - 1 && <Arrow />}
        </li>
      ))}
    </ol>
  );
}

// ---------- Figure 2: the brief ----------

export function BriefMock({ fields }: { fields: { label: string; text: string }[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
      <div className="space-y-2 rounded-lg border p-4" style={{ borderColor: C.line }}>
        {fields.map((f) => (
          <div key={f.label}>
            <p className="text-xs font-semibold" style={{ color: C.mute }}>{f.label}</p>
            <p className="text-sm" style={{ color: C.ink }}>{f.text}</p>
          </div>
        ))}
      </div>
      <Arrow />
      <div className="space-y-2 text-sm">
        {["Play cards", "Every idea prompt", "The obvious answers", "The plain AI chat question", "Practicality estimates", "The Sharks"].map((t) => (
          <p key={t} className="rounded-md px-3 py-1.5" style={{ background: C.soft, color: C.ink }}>same brief → {t}</p>
        ))}
      </div>
    </div>
  );
}

// ---------- Figure 3: the three pushes ----------

export function PushCards({ cards }: { cards: { kind: string; title: string; text: string }[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {cards.map((c) => (
        <div key={c.kind} className="rounded-lg border-2 p-4" style={{ borderColor: C.idea }}>
          <p className="text-xs font-semibold uppercase tracking-[.1em]" style={{ color: C.idea }}>{c.kind}</p>
          <p className="mt-1 font-semibold" style={{ color: C.ink }}>{c.title}</p>
          <p className="mt-1 text-sm" style={{ color: C.mute }}>{c.text}</p>
        </div>
      ))}
    </div>
  );
}

// ---------- Figure 4: who writes the board ----------

const MODEL = { C: { name: "Claude", color: C.claude }, G: { name: "GLM", color: C.glm }, K: { name: "Kimi", color: C.kimi } } as const;
type M = keyof typeof MODEL;
const Chip = ({ m, obvious }: { m: M; obvious?: boolean }) => (
  <span className="flex h-9 items-center justify-center rounded-md text-xs font-semibold text-white" style={{ background: obvious ? C.obvious : MODEL[m].color }} title={obvious ? `Obvious answer, written by ${MODEL[m].name}` : `Idea written by ${MODEL[m].name}`}>
    {obvious ? `obvious · ${MODEL[m].name}` : MODEL[m].name}
  </span>
);

export function BoardDiagram() {
  // planIndustry: idea k of industry p goes to lane (p + k) mod 3; the obvious answer to lane p mod 3.
  const lanes: M[] = ["C", "G", "K"];
  return (
    <div className="space-y-4">
      <div className="phone-fit overflow-x-auto">
        <div className="phone-fit-grid grid min-w-[520px] grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((p) => (
            <div key={p} className="space-y-1.5 rounded-lg p-2" style={{ background: C.soft }}>
              <p className="text-center text-xs font-semibold" style={{ color: C.mute }}>Industry {p + 1}</p>
              {[0, 1, 2].map((k) => <Chip key={k} m={lanes[(p + k) % 3]} />)}
              <Chip m={lanes[p % 3]} obvious />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3 text-sm" style={{ borderColor: C.obvious, color: C.ink }}>
        <span className="rounded-md px-2 py-1 text-xs font-semibold text-white" style={{ background: C.claude }}>Claude</span>
        also answers the brief as a plain chat question (3–5 answers). Those answers, with the grey obvious answers, form the <strong>yardstick</strong> for novelty (Figure 5).
      </div>
      <TimeBar />
    </div>
  );
}

/** The 40-second board: when Claude steps in for a slow GLM or Kimi job, and when the board closes. */
function TimeBar() {
  const at = (s: number) => `${(s / 45) * 100}%`;
  return (
    <div>
      <p className="mb-2 text-xs font-semibold" style={{ color: C.mute }}>One board, in seconds</p>
      <div className="relative h-14">
        <div className="absolute inset-x-0 top-5 h-2 rounded-full" style={{ background: C.line }} />
        <div className="absolute top-5 h-2 rounded-l-full" style={{ left: 0, width: at(18), background: "#a8bcec" }} />
        <div className="absolute top-5 h-2" style={{ left: at(18), width: at(22), background: C.claude, opacity: 0.55 }} />
        {[{ s: 0, t: "All jobs start at once" }, { s: 18, t: "GLM or Kimi still silent → also ask Claude; first good answer wins" }, { s: 40, t: "Cut-off: what is ready shows" }].map((m) => (
          <div key={m.s} className="absolute top-0 text-[11px] leading-tight" style={{ left: at(m.s), transform: m.s === 0 ? "none" : m.s === 40 ? "translateX(-100%)" : "translateX(-50%)", color: C.ink, width: m.s === 18 ? 210 : 140, textAlign: m.s === 40 ? "right" : m.s === 0 ? "left" : "center" }}>
            <span className="dt-num block font-semibold">{m.s}s</span>
            <span className="mt-5 block" style={{ color: C.mute }}>{m.t}</span>
          </div>
        ))}
      </div>
      <div className="h-10" />
    </div>
  );
}

// ---------- Figure 5: novelty as distance ----------

export function NoveltyRings() {
  // Illustrative geometry: the yardstick's centre, its radius R, and where scores 20, 60 and 100 sit.
  const cx = 170, cy = 170, R = 44;
  const obvious = [[-30, 18], [22, -34], [36, 22], [-12, -40], [-40, -10], [10, 38]];
  return (
    <div className="grid items-center gap-6 md:grid-cols-[340px_1fr]">
      <svg viewBox="0 0 340 340" className="w-full max-w-[340px]" role="img" aria-label="Rings around the centre of the obvious answers: one radius scores 20, two radii 60, three radii 100.">
        {[3, 2, 1].map((k) => <circle key={k} cx={cx} cy={cy} r={R * k} fill={k === 1 ? "#e3e7ee" : "none"} stroke={C.line} strokeWidth="2" strokeDasharray={k === 1 ? undefined : "6 5"} />)}
        {obvious.map(([dx, dy], i) => <circle key={i} cx={cx + dx} cy={cy + dy} r="6" fill={C.obvious} stroke="white" strokeWidth="2" />)}
        <circle cx={cx} cy={cy} r="5" fill={C.ink} />
        <text x={cx + 8} y={cy - 6} fontSize="11" fill={C.ink}>centre</text>
        {[1, 2, 3].map((k) => <text key={k} x={cx + R * k * 0.71 + 4} y={cy + R * k * 0.71 + 14} fontSize="12" fontWeight="600" fill={C.mute}>{["20", "60", "100"][k - 1]}</text>)}
        <line x1={cx} y1={cy} x2={cx + R} y2={cy} stroke={C.ink} strokeWidth="1.5" />
        <text x={cx + R / 2} y={cy + 14} fontSize="12" textAnchor="middle" fill={C.ink} fontStyle="italic">R</text>
        <circle cx={cx - R * 2.2 * 0.8} cy={cy - R * 2.2 * 0.6} r="8" fill={C.idea} stroke="white" strokeWidth="2" />
        <text x={cx - R * 2.2 * 0.8 + 12} y={cy - R * 2.2 * 0.6 - 8} fontSize="12" fontWeight="600" fill={C.idea}>your idea ≈ 68</text>
        {/* 1.25 R from the centre: 40 × 1.25 − 20 = 30 */}
        <path d={`M${cx - R * 1.25 * 0.8} ${cy + R * 1.25 * 0.6 - 9}l9 9l-9 9l-9 -9z`} fill={C.chat} stroke="white" strokeWidth="2" />
        <text x={cx - R * 1.25 * 0.8 - 12} y={cy + R * 1.25 * 0.6 + 26} fontSize="12" fontWeight="600" textAnchor="middle" fill={C.chat}>chat answer ≈ 30</text>
      </svg>
      <div className="space-y-3 text-sm" style={{ color: C.ink }}>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Every idea’s name, pitch, description and form → 384 numbers (bge-small-en-v1.5 embedding).</li>
          <li>Centre = average of the yardstick answers. <em>R</em> = their average distance from it.</li>
          <li>Score an idea by how many <em>R</em> it sits from the centre.</li>
        </ol>
        <p className="rounded-lg px-4 py-3 font-mono text-sm" style={{ background: C.soft }}>novelty = clamp(100 × (distance ÷ R − 0.5) ÷ 2.5, 0, 100)</p>
        <table className="w-full text-sm">
          <thead><tr style={{ color: C.mute }}><th className="py-1 text-left font-medium">Distance</th><th className="text-left font-medium">Novelty</th><th className="text-left font-medium">Reads as</th></tr></thead>
          <tbody>
            {[["1 × R", "20", "a typical obvious answer"], ["2 × R", "60", "twice as far out"], ["3 × R or more", "100", "the top of the scale"]].map(([d, n, r]) => <tr key={n} className="border-t" style={{ borderColor: C.line }}><td className="py-1.5">{d}</td><td className="dt-num font-semibold">{n}</td><td style={{ color: C.mute }}>{r}</td></tr>)}
          </tbody>
        </table>
        <p className="text-xs" style={{ color: C.mute }}>Illustrative example: R = 0.10 and an idea at distance 0.20 → 100 × (2 − 0.5) ÷ 2.5 = 60. The 20 for one radius is built into the formula, not measured.</p>
      </div>
    </div>
  );
}

// ---------- Figure 6: practicality ----------

export function PracticalityScale({ example }: { example: { name: string; estimate: number; viability: number; feasibility: number; shark: number } }) {
  const pos = (n: number) => `${n}%`;
  return (
    <div className="space-y-6">
      <div>
        <div className="relative h-3 rounded-full" style={{ background: "linear-gradient(to right, #f4d8d4, #fff4de 50%, #e9f4ed)" }}>
          {[{ n: example.estimate, hollow: true }, { n: example.shark, hollow: false }].map((m) => <span key={String(m.hollow)} className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px]" style={{ left: pos(m.n), borderColor: C.idea, background: m.hollow ? "white" : C.idea }} />)}
        </div>
        <div className="relative mt-2 h-14 text-xs" style={{ color: C.mute }}>
          {[{ n: 0, t: "0 · cannot meet the brief’s limits" }, { n: 50, t: "50 · plausible after big assumptions" }, { n: 100, t: "100 · straightforward with known parts" }].map((a) => <span key={a.n} className="absolute w-40" style={{ left: pos(a.n), transform: a.n === 0 ? "none" : a.n === 100 ? "translateX(-100%)" : "translateX(-50%)", textAlign: a.n === 0 ? "left" : a.n === 100 ? "right" : "center" }}>{a.t}</span>)}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div className="rounded-lg border-2 p-3" style={{ borderColor: C.idea }}>
          <p className="text-xs font-semibold" style={{ color: C.mute }}>On the Ideas screen · AI estimate</p>
          <p className="text-sm" style={{ color: C.ink }}>One model scores every idea (and every chat answer) in one batch, against budget, size and build limits.</p>
          <p className="dt-num mt-1 text-2xl font-semibold" style={{ color: C.idea }}>○ {example.estimate}</p>
        </div>
        <Arrow />
        <div className="rounded-lg p-3 text-white" style={{ background: C.idea }}>
          <p className="text-xs font-semibold opacity-80">After the Sharks judge a kept idea · Shark score</p>
          <p className="text-sm">(viability {example.viability} + feasibility {example.feasibility}) ÷ 2 × 10</p>
          <p className="dt-num mt-1 text-2xl font-semibold">● {example.shark}</p>
        </div>
      </div>
      <p className="text-xs" style={{ color: C.mute }}>Sample run: {example.name}. On the map this shows as a hollow dot with an arrow up to the filled one.</p>
    </div>
  );
}

// ---------- Figure 7 caption helper: the chat comparison as bars ----------

export function GapBars({ ideas, chat, chatLabel }: { ideas: number; chat: number; chatLabel: string }) {
  const bar = (label: string, v: number, color: string, mark: ReactNode) => (
    <div className="grid grid-cols-[150px_1fr_40px] items-center gap-3 text-sm">
      <span style={{ color: C.ink }}>{mark} {label}</span>
      <span className="h-4 rounded-r-md" style={{ width: `${v}%`, background: color }} />
      <span className="dt-num font-semibold" style={{ color }}>{v}</span>
    </div>
  );
  return (
    <div className="space-y-2 rounded-lg p-4" style={{ background: C.soft }}>
      <p className="text-xs font-semibold" style={{ color: C.mute }}>Mean novelty, same yardstick (sample run)</p>
      {bar("Your ideas", ideas, C.idea, "●")}
      {bar(chatLabel, chat, C.chat, "◆")}
      <p className="text-sm font-semibold" style={{ color: C.ink }}>Gap: {ideas - chat} points further from the obvious answer.</p>
    </div>
  );
}

// ---------- Figure 8: prototype ----------

export function DesignTree({ dims }: { dims: { key: string; label: string; question: string; parent: string | null }[] }) {
  const heads = dims.filter((d) => !d.parent);
  const checks = [["Watertight", "no holes in the mesh"], ["One solid", "a single connected part"], ["Fits the bed", "220 × 220 × 250 mm"], ["Stands up", "≥ 60 mm² flat on the bed"]];
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <p className="mb-2 text-xs font-semibold" style={{ color: C.mute }}>Design review · six scores, 1–10 (a model’s judgement)</p>
        <div className="space-y-2">
          {heads.map((h) => (
            <div key={h.key} className="rounded-lg border p-3" style={{ borderColor: C.line }}>
              <p className="font-semibold" style={{ color: C.ink }}>{h.label} <span className="text-xs font-normal" style={{ color: C.mute }}>{h.question}</span></p>
              {dims.filter((d) => d.parent === h.key).map((c) => <p key={c.key} className="ml-4 mt-1 border-l-2 pl-3 text-sm" style={{ borderColor: C.line, color: C.ink }}>{c.label} <span className="text-xs" style={{ color: C.mute }}>{c.question}</span></p>)}
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold" style={{ color: C.mute }}>Printable? · measured by the 3D engine, all four must pass</p>
        <ul className="grid grid-cols-2 gap-2">
          {checks.map(([t, d]) => <li key={t} className="rounded-lg p-3" style={{ background: "#e9f4ed" }}><p className="font-semibold" style={{ color: C.ink }}>✓ {t}</p><p className="text-xs" style={{ color: C.mute }}>{d}</p></li>)}
        </ul>
        <p className="mt-3 text-xs" style={{ color: C.mute }}>Plus warnings (not failures): overhang above 15% may need supports; walls under 1.2 mm; very tall, thin shapes.</p>
      </div>
    </div>
  );
}

// ---------- Figure 9: the panel ----------

export function SharkPanel({ sharks }: { sharks: { id: string; name: string; role: string; home: readonly string[]; intro: string }[] }) {
  return (
    <div className="space-y-3">
      <div className="rounded-lg px-4 py-2 text-sm text-white" style={{ background: C.ink }}>One model plays all four Sharks (Claude by default; GLM or Kimi can be chosen). They are four viewpoints, not four independent models.</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {sharks.map((s) => {
          const contrarian = s.id === "snarks";
          return (
            <div key={s.id} className="rounded-lg border-2 p-3" style={{ borderColor: contrarian ? "#e0533d" : C.line }}>
              <p className="font-semibold" style={{ color: C.ink }}>{s.name}</p>
              <p className="text-xs" style={{ color: C.mute }}>{s.role}</p>
              <p className="mt-2 inline-block rounded px-2 py-0.5 text-xs" style={{ background: C.soft, color: C.ink }}>home lens: {s.home.join(", ")}</p>
              <p className="mt-2 text-sm" style={{ color: C.ink }}>{s.intro}</p>
              {contrarian && <p className="mt-2 text-xs font-semibold" style={{ color: "#e0533d" }}>The only Shark who can take points off (0–10) for a generic idea.</p>}
            </div>
          );
        })}
      </div>
      <p className="text-sm" style={{ color: C.ink }}>Every Shark scores every idea on all three lenses, 1–10: <strong>desirability</strong> (would the household want it?), <strong>viability</strong> (can it be a business?), <strong>feasibility</strong> (can it be built and does it work?).</p>
    </div>
  );
}

// ---------- Figure 10: the Shark total, worked ----------

export interface TotalExample { name: string; tag: string; scores: { shark: string; d: number; v: number; f: number }[] | null; lens: { desirability: number; viability: number; feasibility: number }; penalty: number; total: number }

export function SharkTotals({ examples }: { examples: TotalExample[] }) {
  const seg = (v: number, color: string, label: string) => <span className="flex h-7 items-center justify-center text-xs font-semibold text-white" style={{ width: `${(v / 30) * 100}%`, background: color }} title={label}>{v}</span>;
  return (
    <div className="space-y-5">
      {examples.map((e) => (
        <div key={e.name} className="space-y-2">
          <p className="font-semibold" style={{ color: C.ink }}>{e.name} <span className="text-xs font-normal" style={{ color: C.mute }}>{e.tag}</span></p>
          {e.scores && (
            <div className="phone-fit overflow-x-auto">
              <table className="min-w-[420px] text-sm">
                <thead><tr style={{ color: C.mute }}><th className="pr-6 text-left font-medium">Shark</th><th className="pr-6 text-left font-medium">Desirability</th><th className="pr-6 text-left font-medium">Viability</th><th className="text-left font-medium">Feasibility</th></tr></thead>
                <tbody>
                  {e.scores.map((s) => <tr key={s.shark} className="border-t" style={{ borderColor: C.line }}><td className="py-1 pr-6">{s.shark}</td><td className="dt-num pr-6">{s.d}</td><td className="dt-num pr-6">{s.v}</td><td className="dt-num">{s.f}</td></tr>)}
                  <tr className="border-t-2 font-semibold" style={{ borderColor: C.ink }}><td className="py-1 pr-6">Average</td><td className="dt-num pr-6">{e.lens.desirability}</td><td className="dt-num pr-6">{e.lens.viability}</td><td className="dt-num">{e.lens.feasibility}</td></tr>
                </tbody>
              </table>
            </div>
          )}
          <div className="flex w-full max-w-xl overflow-hidden rounded-md" style={{ background: C.line }}>
            {seg(e.lens.desirability, "#4f7be6", "desirability")}
            {seg(e.lens.viability, "#2458d9", "viability")}
            {seg(e.lens.feasibility, "#163c9e", "feasibility")}
          </div>
          <p className="text-sm" style={{ color: C.ink }}>
            {e.lens.desirability} + {e.lens.viability} + {e.lens.feasibility} = {Math.round((e.lens.desirability + e.lens.viability + e.lens.feasibility) * 10) / 10}
            {" "}− Snarks’ penalty <strong style={{ color: e.penalty ? "#e0533d" : C.ink }}>{e.penalty}</strong> = <strong className="dt-num text-base">{e.total}</strong> / 30
          </p>
        </div>
      ))}
    </div>
  );
}

// ---------- Figure 11: plan ----------

export function QuadrantGuide() {
  const q = [
    { t: "Safe bet", d: "Easy to make, but close to what AI suggests anyway.", bg: "#eef3fa" },
    { t: "Build this", d: "Far from the obvious and plausible within the brief. Prototype it first.", bg: "#e9f4ed" },
    { t: "Skip", d: "Obvious and hard to make.", bg: "#f4f4f3" },
    { t: "Moonshot: worth showcasing", d: "Far from the obvious but hard to make. Never deleted; shown in the report.", bg: "#fff4de" },
  ];
  return (
    <div className="grid max-w-2xl grid-cols-[auto_1fr_1fr] gap-2 text-sm">
      <span className="row-span-2 self-center text-xs [writing-mode:vertical-rl] rotate-180" style={{ color: C.mute }}>Practicality →</span>
      {q.map((x) => <div key={x.t} className="rounded-lg p-3" style={{ background: x.bg }}><p className="font-semibold" style={{ color: C.ink }}>{x.t}</p><p className="text-xs" style={{ color: C.mute }}>{x.d}</p></div>)}
      <span />
      <span className="col-span-2 text-center text-xs" style={{ color: C.mute }}>Novelty → (split at 50 on both axes: a working guide, not a pass mark)</span>
    </div>
  );
}

// ---------- Figure 12: models and jobs ----------

export function ModelMatrix({ rows, cols }: { cols: string[]; rows: { job: string; marks: (string | null)[] }[] }) {
  return (
    <div className="phone-fit overflow-x-auto">
      <table className="min-w-[600px] text-sm">
        <thead><tr><th className="py-2 pr-4 text-left font-medium" style={{ color: C.mute }}>Job</th>{cols.map((c) => <th key={c} className="px-2 py-2 text-center font-semibold" style={{ color: C.ink }}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.job} className="border-t" style={{ borderColor: C.line }}>
              <td className="py-2 pr-4" style={{ color: C.ink }}>{r.job}</td>
              {r.marks.map((m, i) => <td key={i} className="px-2 text-center">{m ? <span className="inline-block rounded px-2 py-0.5 text-xs font-semibold text-white" style={{ background: m === "default" ? C.ink : m === "option" ? "#9aa3b2" : C.idea }}>{m === "yes" ? "●" : m}</span> : <span style={{ color: C.line }}>—</span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
