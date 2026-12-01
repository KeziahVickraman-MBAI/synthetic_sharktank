"use client";
// Product proposal as a hang-tag: clipped top corners and a punched hole, name and price
// first, then the same fields in the same order on every card.
import type { IdeaFields } from "@/lib/schemas";

export const CARD_FIELDS: [keyof IdeaFields, string][] = [
  ["target_customer", "Target customer"],
  ["problem_solved", "Problem it solves"],
  ["differentiation", "How it's different from existing listings"],
  ["price_point", "Rough price point"],
];

const TAG = "[clip-path:polygon(24px_0,calc(100%-24px)_0,100%_24px,100%_100%,0_100%,0_24px)]";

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
  const edge = tone === "selected" ? "bg-action p-[3px]" : "bg-rule p-px";
  return (
    <div className={`${TAG} ${edge} h-full`}>
      <article className={`${TAG} relative flex h-full flex-col gap-4 px-5 pb-5 pt-9 text-[15px] ${tone === "dim" ? "bg-paper" : "bg-sheet"}`}>
        <span aria-hidden className="absolute left-1/2 top-3 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-rule bg-paper" />
        <header className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {number !== undefined && <p className="label">Idea {number}</p>}
              <h3 className={`heading text-2xl ${tone === "dim" ? "line-through decoration-2" : ""}`}>{idea.name}</h3>
            </div>
            {badge}
          </div>
          <p className="leading-relaxed">{idea.pitch}</p>
        </header>
        <dl className="space-y-3">
          {CARD_FIELDS.map(([k, label]) => (
            <div key={k}>
              <dt className="label">{label}</dt>
              <dd className={k === "price_point" ? "num text-lg font-semibold" : ""}>{(idea[k] as string) || "Not given"}</dd>
            </div>
          ))}
          <div>
            <dt className="label">Ideation method</dt>
            <dd>
              {idea.method}
              {idea.method_detail ? `: ${idea.method_detail}` : ""}
            </dd>
          </div>
        </dl>
        {children && <footer className="mt-auto flex flex-wrap gap-2 border-t border-rule pt-4">{children}</footer>}
      </article>
    </div>
  );
}
