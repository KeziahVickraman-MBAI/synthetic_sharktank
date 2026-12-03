"use client";
// A concise pitch board; supporting information is available on demand.
import type { IdeaFields } from "@/lib/schemas";

export const CARD_FIELDS: [keyof IdeaFields, string][] = [
  ["target_customer", "Target customer"],
  ["problem_solved", "Problem it solves"],
  ["differentiation", "How it's different from existing listings"],
  ["price_point", "Rough price point"],
];


export default function IdeaCard({
  idea,
  number,
  tone = "default",
  badge,
  children,
}: {
  idea: IdeaFields;
  number?: number;
  tone?: "default" | "selected" | "dim";
  badge?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const edge = tone === "selected" ? "border-action ring-1 ring-action" : "border-rule";
  return (
    <div className={`${edge} pitch-board h-full border ${tone === "selected" ? "pitch-board-selected" : "bg-sheet"}`}>
      <article className={`relative flex h-full flex-col gap-4 p-5 text-[15px] ${tone === "dim" ? "opacity-60" : ""}`}>
        <header className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {number !== undefined && <p className="label mb-2">PITCH 0{number}</p>}
              <h3 className={`heading text-[22px] ${tone === "dim" ? "line-through decoration-2" : ""}`}>{idea.name}</h3>
            </div>
            {badge}
          </div>
          <p className="leading-relaxed">{idea.pitch}</p>
        </header>
        <p className="font-semibold">{idea.price_point || "Price to explore"}</p>
        {idea.differentiation && <p className="text-sm text-slate"><span className="font-medium text-ink">The edge: </span>{idea.differentiation}</p>}
        <details className="border-t border-rule pt-3"><summary className="text-sm font-medium text-slate">Explore this pitch</summary>
        <dl className="mt-4 space-y-3">
          {CARD_FIELDS.filter(([k]) => k !== "price_point" && k !== "differentiation").map(([k, label]) => (
            <div key={k} className={`pitch-detail ${k === "target_customer" ? "pitch-detail-customer" : "pitch-detail-problem"}`}>
              <dt className="pitch-detail-label">{label}</dt>
              <dd className={k === "price_point" ? "num text-lg font-semibold" : ""}>{(idea[k] as string) || "Not given"}</dd>
            </div>
          ))}
          <div className="pitch-detail pitch-detail-method">
            <dt className="pitch-detail-label">Ideation method</dt>
            <dd>
              {idea.method}
              {idea.method_detail ? `: ${idea.method_detail}` : ""}
            </dd>
          </div>
        </dl>
        </details>
        {children && <footer className="mt-auto flex flex-wrap gap-2 border-t border-rule pt-4">{children}</footer>}
      </article>
    </div>
  );
}
