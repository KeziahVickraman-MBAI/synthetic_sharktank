"use client";
// DVF rubric display. Hover (or focus) any criterion to see its 1 / 3 / 5 anchors.
import { useState } from "react";
import { GROUPS, RUBRIC, type CriterionId } from "../../config/rubric";

export const GROUP_STYLE: Record<string, string> = {
  Desirability: "text-near",
  Viability: "text-gold",
  Feasibility: "text-stretch",
};

/** A criterion label with its anchors in a hover tooltip. */
export function Criterion({ id, children }: { id: CriterionId; children?: React.ReactNode }) {
  const c = RUBRIC.find((r) => r.id === id)!;
  return (
    <span tabIndex={0} className="group relative inline-block cursor-help outline-none">
      {children ?? (
        <>
          <b className={GROUP_STYLE[c.group]}>{c.id}</b> {c.label}
        </>
      )}
      <span className="pointer-events-none absolute left-0 bottom-full z-30 mb-2 hidden w-72 rounded-lg border border-line bg-surface-2 p-3 text-left text-xs font-normal normal-case tracking-normal text-ink shadow-xl group-hover:block group-focus:block">
        <span className="block font-semibold mb-1">
          {c.id} · {c.label}
        </span>
        {([1, 3, 5] as const).map((n) => (
          <span key={n} className="block">
            <b className="text-gold">{n}</b> {c.anchors[n]}
          </span>
        ))}
      </span>
    </span>
  );
}

/** The "How we score" panel. */
export default function RubricPanel({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card p-0!">
      <button className="flex w-full items-center justify-between px-5 py-3 text-left" onClick={() => setOpen(!open)}>
        <span>
          <span className="kicker">How we score</span>
          <span className="ml-3 text-xs text-muted">DVF rubric, 1–5 per criterion (placeholder). Hover a criterion for its anchors.</span>
        </span>
        <span className="text-muted">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="grid gap-4 border-t border-line px-5 py-4 md:grid-cols-3">
          {GROUPS.map((g) => (
            <div key={g}>
              <div className={`display text-xl ${GROUP_STYLE[g]}`}>{g}</div>
              <ul className="mt-1 space-y-1 text-sm">
                {RUBRIC.filter((c) => c.group === g).map((c) => (
                  <li key={c.id}>
                    <Criterion id={c.id} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="md:col-span-3 text-xs text-muted">
            Each Shark scores every idea on all nine criteria. An idea&apos;s D, V and F scores are the Sharks&apos; average for that group
            (out of 15); the total is out of 45. The highest total is recommended (ties go to higher Desirability).
          </p>
        </div>
      )}
    </div>
  );
}
