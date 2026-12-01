import { Suspense } from "react";
import { StartButton } from "@/components/StartSession";

// How it works: four steps and three human gates, in order.
const FLOW: { title: string; text: string; gate?: boolean }[] = [
  { title: "Answer six questions", text: "About your store, customers, sourcing and limits." },
  { title: "Gate 1: confirm the problem", text: "You approve or edit the problem statement.", gate: true },
  { title: "Get three ideas", text: "New physical products, each from a named creative method." },
  { title: "Gate 2: choose who pitches", text: "Keep, edit, discard or regenerate; pick up to three.", gate: true },
  { title: "Face the Shark Panel", text: "Three Sharks score every idea on nine criteria." },
  { title: "Gate 3: make the call", text: "Accept the Panel's pick or overrule it.", gate: true },
  { title: "Leave with one to build", text: "Your product, scorecard and a build plan." },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="grid gap-10 pt-4 lg:grid-cols-[3fr_2fr] lg:items-start">
        <div className="space-y-6">
          <p className="label">For e-commerce sellers</p>
          <h1 className="heading text-[2rem] sm:text-5xl max-w-[26ch]">Pitch three product ideas to a panel of Sharks and leave with one to build</h1>
          <p className="prose-width text-[17px] leading-relaxed text-slate">
            Six questions about your store. Three new physical products. A scorecard from three judges who look at desirability,
            viability and feasibility. You make every final decision.
          </p>
          <Suspense fallback={<div className="min-h-11" />}>
            <StartButton />
          </Suspense>
        </div>
        <ScorecardTeaser />
      </section>

      <section className="space-y-6" aria-labelledby="how">
        <h2 id="how" className="heading text-[28px]">
          How it works
        </h2>
        <ol className="relative grid gap-0 lg:grid-cols-7">
          {FLOW.map((s, i) => {
            const n = FLOW.slice(0, i + 1).filter((x) => !x.gate).length;
            return (
              <li key={s.title} className="relative flex gap-4 pb-6 lg:flex-col lg:gap-3 lg:pb-0 lg:pr-4">
                {/* connector */}
                {i < FLOW.length - 1 && (
                  <span aria-hidden className="absolute left-[19px] top-10 bottom-0 w-0.5 bg-rule lg:left-10 lg:right-0 lg:top-[19px] lg:bottom-auto lg:h-0.5 lg:w-auto" />
                )}
                {s.gate ? (
                  <span aria-hidden className="relative z-10 grid h-10 w-10 shrink-0 place-items-center">
                    <span className="absolute h-7 w-7 rotate-45 rounded-sm border-2 border-ink bg-sheet" />
                  </span>
                ) : (
                  <span aria-hidden className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink num text-lg font-semibold text-paper">
                    {n}
                  </span>
                )}
                <div className="space-y-1 pt-1.5 lg:pt-0">
                  <h3 className={`text-[15px] font-semibold text-ink`}>{s.title}</h3>
                  <p className="text-sm text-slate">{s.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="label flex items-center gap-2">
          <span aria-hidden className="inline-block h-3 w-3 rotate-45 rounded-[2px] border-2 border-ink bg-sheet" />
          Gates are where you decide. Nothing moves on without you.
        </p>
      </section>
    </div>
  );
}

/** A small, static preview of the scorecard: the thing you leave with. */
function ScorecardTeaser() {
  const rows: [string, number[]][] = [
    ["Clear customer pain", [5, 4, 5]],
    ["Differentiation", [2, 5, 2]],
    ["Margin potential", [3, 2, 3]],
  ];
  return (
    <figure className="overflow-hidden rounded-md border border-rule bg-sheet" aria-label="Example scorecard">
      <div className="h-1.5 bg-ink" />
      <div className="p-5 space-y-3">
        <figcaption className="flex items-end justify-between">
          <span className="text-sm font-semibold">Example scorecard</span>
          <span className="num text-4xl font-bold">
            32.3<span className="text-lg text-slate"> / 45</span>
          </span>
        </figcaption>
        <table className="w-full text-sm">
          <thead>
            <tr className="label text-left">
              <th className="py-1 font-medium">Criterion</th>
              {["Mei Lin", "Arjun", "Sofia"].map((n) => (
                <th key={n} className="py-1 text-center font-medium">
                  {n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, s]) => {
              const split = Math.max(...s) - Math.min(...s) >= 2;
              return (
                <tr key={label}>
                  <td className={`py-1.5 pl-2 ${split ? "border-l-[3px] border-split-ink" : "border-l-[3px] border-transparent"}`}>{label}</td>
                  {s.map((v, i) => (
                    <td key={i} className={`num text-center text-lg font-semibold ${v >= 4 ? "text-strong" : v <= 2 ? "text-weak" : ""}`}>
                      {v}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="label">Amber edge: the Sharks disagree by 2 points or more.</p>
      </div>
    </figure>
  );
}
