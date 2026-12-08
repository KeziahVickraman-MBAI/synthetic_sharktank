// The one picture that explains the product: plain prompts land in a tight cluster around the
// average; the process spreads ideas away from it. Illustrative positions, not measured data.
const CLUSTER = [
  [0, 0], [9, -6], [-8, -7], [7, 9], [-10, 6], [14, 3], [-3, 13], [-15, -2], [3, -14],
];
const SPREAD = [
  [-52, -38], [40, -50], [58, 6], [-60, 14], [22, 48], [-28, 52], [6, -20], [-14, -62], [62, -30],
];

function Plot({ title, note, points, spread }: { title: string; note: string; points: number[][]; spread: boolean }) {
  return (
    <figure className="min-w-0 flex-1">
      <svg viewBox="-80 -80 160 160" className="w-full rounded-xl bg-ocean" role="img" aria-label={`${title}: ${note}`}>
        <circle r="24" fill="none" stroke="var(--color-line-strong)" strokeDasharray="3 4" />
        <path d="M-4 0 H4 M0 -4 V4" stroke="var(--color-mist)" strokeWidth="1" />
        {points.map(([x, y], i) =>
          spread ? (
            <circle key={i} cx={x} cy={y} r="4.5" fill="var(--color-cyan)" />
          ) : (
            <circle key={i} cx={x} cy={y} r="4.5" fill="var(--color-navy)" stroke="var(--color-faded)" strokeWidth="1.5" />
          ),
        )}
      </svg>
      <figcaption className="mt-3">
        <span className="block font-semibold text-foam">{title}</span>
        <span className="block text-sm text-mist">{note}</span>
      </figcaption>
    </figure>
  );
}

export default function AverageFigure() {
  return (
    <div>
      <div className="flex gap-4 sm:gap-6">
        <Plot title="A plain prompt" note="Ideas bunch around the average." points={CLUSTER} spread={false} />
        <Plot title="With the process" note="Ideas spread away from it." points={SPREAD} spread />
      </div>
      <p className="mt-4 text-sm text-mist">Each dot is one idea. The cross is the average answer; the dashed ring is how far plain-prompt ideas usually sit from it.</p>
    </div>
  );
}
