"use client";
// Product proposal card. Every card shows the same fields in the same order.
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
  return (
    <article
      className={`card flex flex-col gap-4 text-sm transition ${
        tone === "selected" ? "border-gold! shadow-[0_0_40px_-14px_rgb(232_181_74/0.7)]" : tone === "dim" ? "opacity-40" : ""
      }`}
    >
      <header className="flex items-start gap-3">
        {number !== undefined && <span className="display text-4xl text-gold/80 leading-none">{number}</span>}
        <div className="flex-1">
          <h3 className="display text-3xl leading-none">{idea.name}</h3>
          <p className="mt-2 text-base text-ink/90">{idea.pitch}</p>
        </div>
        {badge}
      </header>
      <dl className="space-y-2">
        {CARD_FIELDS.map(([k, label]) => (
          <div key={k}>
            <dt className="text-[10px] uppercase tracking-[0.2em] text-muted">{label}</dt>
            <dd className="text-ink/90">{(idea[k] as string) || "–"}</dd>
          </div>
        ))}
        <div>
          <dt className="text-[10px] uppercase tracking-[0.2em] text-muted">Ideation method used</dt>
          <dd className="text-gold-soft">
            {idea.method}
            {idea.method_detail ? `: ${idea.method_detail}` : ""}
          </dd>
        </div>
      </dl>
      {children && <footer className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3">{children}</footer>}
    </article>
  );
}
