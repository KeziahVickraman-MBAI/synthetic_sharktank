"use client";
// DVF rubric display. Hover or focus any criterion to see its 1 / 3 / 5 anchors.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { GROUPS, RUBRIC, type CriterionId } from "../../config/rubric";

/** A criterion label with its anchors in a hover/focus tooltip. */
export function Criterion({ id, children }: { id: CriterionId; children?: React.ReactNode }) {
  const c = RUBRIC.find((r) => r.id === id)!;
  return (
    <span tabIndex={0} className="group relative inline-block cursor-help rounded-sm">
      {children ?? (
        <>
          <span className="num font-semibold">{c.id}</span> {c.label}
        </>
      )}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-0 bottom-full z-30 mb-2 hidden w-72 rounded-md border border-ink bg-sheet p-3 text-left text-[13px] font-normal leading-snug text-ink group-hover:block group-focus:block"
      >
        <span className="mb-1 block font-semibold">
          {c.id} · {c.label}
        </span>
        {([1, 3, 5] as const).map((n) => (
          <span key={n} className="block">
            <span className="num font-bold">{n}</span> {c.anchors[n]}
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
    <section className="rounded-md border border-rule bg-sheet">
      <button aria-expanded={open} className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left" onClick={() => setOpen(!open)}>
        <span>
          <span className="font-semibold">How we score</span>
          <span className="ml-2 text-sm text-slate">Nine criteria, 1–5 each (placeholder rubric). Hover a criterion for its anchors.</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="grid gap-5 border-t border-rule px-5 py-4 md:grid-cols-3">
          {GROUPS.map((g) => (
            <div key={g}>
              <h3 className="heading text-xl">{g}</h3>
              <ul className="mt-1 space-y-1.5 text-[15px]">
                {RUBRIC.filter((c) => c.group === g).map((c) => (
                  <li key={c.id}>
                    <Criterion id={c.id} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="md:col-span-3 prose-width text-sm text-slate">
            Each Shark scores every idea on all nine criteria. An idea&apos;s D, V and F scores are the Sharks&apos; average for that group (out of 15); the total is out
            of 45. The highest total is recommended (ties go to higher Desirability).
          </p>
        </div>
      )}
    </section>
  );
}
