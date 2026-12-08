"use client";
// A Shark's record, folded away until asked for: its judging rules on each lens (with the cases
// behind each rule) and its case book (real, publicly reported pitch decisions, each with the reason
// given, paraphrased, and a link to the source). Shown on each Shark's intro tile and under each
// verdict; under a verdict, the case the verdict cites is shown first.
// The Sharks are cartoon characters: the cases are the public record of the investor a Shark is
// modelled on, and the rules are this project's reading of them, never the investor's words.
import { modelledOnLine, SHARK_DISCLAIMER, tankShark } from "../../../../config/tank/sharks";
import { caseById, DECISION_LABEL, loadCaseBook, sharkRecord, type SharkCase } from "@/lib/tank/sharkCases";
import { LENSES } from "@/lib/tank/types";
import { Badge } from "@/components/ui/badge";

/** The case from this Shark's book that a verdict names, if any. Longest product name first, so "Keen Home Smart Vent" wins over a shorter match. */
export function citedCase(sharkId: string, text: string): SharkCase | null {
  const cases = [...sharkRecord(sharkId).cases].sort((a, b) => b.product.length - a.product.length);
  return cases.find((c) => text.includes(c.product)) ?? null;
}

function CaseRow({ c, cited }: { c: SharkCase; cited?: boolean }) {
  return (
    <li className={cited ? "rounded-lg bg-cyan-soft p-3" : ""}>
      <p className="flex flex-wrap items-center gap-2 text-foam">
        <span className="font-medium">{c.product}</span>
        <Badge tone={c.decision === "backed" ? "cyan" : "neutral"}>{DECISION_LABEL[c.decision]}</Badge>
        <span className="dt-num text-xs text-mist">{c.year}</span>
        {cited && <Badge tone="outline">Cited in this verdict</Badge>}
      </p>
      <p className="mt-1 text-mist">
        {c.reason}{" "}
        <a className="dt-link" href={c.source} target="_blank" rel="noreferrer noopener">
          Source
        </a>
      </p>
    </li>
  );
}

/** One Shark's rules and cases in a folded section. Pass `verdict` to show the case it cites first. */
export default function SharkCaseBook({ sharkId, verdict, className = "" }: { sharkId: string; verdict?: string; className?: string }) {
  const shark = tankShark(sharkId);
  const rec = sharkRecord(sharkId, loadCaseBook());
  const cited = verdict ? citedCase(sharkId, verdict) : null;
  return (
    <details className={`rounded-xl border border-line bg-navy text-sm ${className}`}>
      <summary className="flex min-h-11 cursor-pointer items-center px-3 text-foam">
        <span>
          <span className="font-medium">{shark.name}&apos;s record</span>
          <span className="text-mist">
            : {rec.rules.length} rules, {rec.cases.length} cases
          </span>
        </span>
      </summary>
      <div className="space-y-4 border-t border-line p-3">
        <p className="text-mist">
          {modelledOnLine(sharkId)} The cases are real, publicly reported decisions, paraphrased from the linked pages; the rules are this panel&apos;s reading of them. {SHARK_DISCLAIMER}
        </p>
        {cited && (
          <div>
            <h4 className="font-medium text-foam">The case this verdict cites</h4>
            <ul className="mt-2">
              <CaseRow c={cited} cited />
            </ul>
          </div>
        )}
        <div className="space-y-3">
          <h4 className="font-medium text-foam">How {shark.name} judges</h4>
          {LENSES.map((l) => {
            const rules = rec.rules.filter((r) => r.lens === l.id);
            return (
              <div key={l.id}>
                <p className="text-xs font-medium text-mist-hi">{l.label}</p>
                <ul className="mt-1 space-y-2">
                  {rules.map((r) => (
                    <li key={r.id} className="text-mist">
                      <span className="dt-num text-foam">{r.effect > 0 ? `+${r.effect}` : r.effect}</span> {r.rule} <span className="text-mist-hi">From: {r.cases.map((id) => caseById(id)?.product ?? id).join(", ")}.</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <div>
          <h4 className="font-medium text-foam">Usual tough questions</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-mist">
            {rec.questions.map((q) => (
              <li key={q.pattern}>{q.pattern}</li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-medium text-foam">Case book</h4>
          <ul className="mt-2 space-y-3">
            {rec.cases.map((c) => (
              <CaseRow key={c.id} c={c} cited={c.id === cited?.id} />
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}
