// Stage 4b in the idea's side panel: the closest thing you can actually buy, field by field.
// Facts about a product are labelled Evidence only when the product is on the shelf with a source
// link (claimKind); the field comparison is labelled Measured. No number is ever shown for an
// industry without a shelf.
import { ExternalLink } from "lucide-react";
import { hasShelf, shelfProduct, SHELF } from "../../../../config/tank/shelf";
import { claimKind, NO_SHELF_LABEL, nearTies } from "@/lib/tank/shelf";
import { SHELF_FIELD_LABELS, SHELF_FIELDS, type FieldMatch, type Idea, type ShelfProduct, type TankSession } from "@/lib/tank/types";
import { cn } from "@/lib/utils";

const MATCH_STYLE: Record<FieldMatch, string> = {
  same: "border-coral/40 bg-coral-soft text-coral",
  close: "border-line-strong bg-ocean text-mist-hi",
  different: "border-cyan/30 bg-cyan-soft text-cyan",
};
const STATUS_WORDS: Record<ShelfProduct["status"], string> = { on_sale: "On sale", exited: "No longer sold", acquired: "Acquired, still sold" };

export const checkedOn = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** In words, what a shelf index means. Same scale as the novelty index: 20 = as close as two rival products. */
export function shelfWords(index: number): string {
  if (index <= 25) return "About as close as two rival products";
  if (index < 50) return "Some distance from what is on sale";
  return "Far from anything on sale";
}

function Tag({ kind }: { kind: "evidence" | "assumption" | "measured" }) {
  const label = kind === "evidence" ? "Evidence" : kind === "assumption" ? "Assumption" : "Measured";
  return <span className={cn("rounded border px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide", kind === "assumption" ? "border-coral/40 text-coral" : "border-line-strong text-mist-hi")}>{label}</span>;
}

function ProductFacts({ p }: { p: ShelfProduct }) {
  const kind = claimKind(p.id, SHELF);
  return (
    <div className="space-y-1.5 rounded-lg border border-line bg-ocean/40 p-3">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-foam">{p.name}</span>
        <span className="text-sm text-mist">by {p.maker}</span>
        <Tag kind={kind} />
      </p>
      <p className="text-sm text-foam">{p.what_it_does}</p>
      <p className="text-sm text-mist-hi">
        {p.price} · {STATUS_WORDS[p.status]}
        {p.exit_note ? `: ${p.exit_note}` : ""}
      </p>
      {p.subscription && <p className="text-sm text-mist-hi">Paid plan: {p.subscription}</p>}
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {p.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan underline-offset-2 hover:underline">
            {s.label}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        ))}
      </p>
      <p className="text-xs text-mist">Checked on {checkedOn(p.checked_on)}</p>
    </div>
  );
}

export default function ShelfCheck({ session, idea }: { session: TankSession; idea: Idea }) {
  const shelf = session.shelf;
  const point = shelf?.points[idea.id];
  const head = <dt className="dt-label">Closest thing you can buy</dt>;

  if (!hasShelf(idea.industry) || (point && !point.covered))
    return (
      <div>
        {head}
        <dd className="mt-1 text-sm text-mist-hi">{NO_SHELF_LABEL}</dd>
      </div>
    );
  if (!point || point.index === null || !point.fields)
    return (
      <div>
        {head}
        <dd className="mt-1 text-sm text-mist">Not measured against real products yet. It needs the embedding engine (npm run backend){session.mode === "live" ? " and a connected model to describe the idea" : ""}.</dd>
      </div>
    );

  const ties = nearTies(point).map(shelfProduct).filter((p): p is ShelfProduct => !!p);
  const nearest = ties[0];
  const theirs = nearest?.fields;
  return (
    <div>
      {head}
      <dd className="mt-2 space-y-3">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="dt-num text-sm font-semibold text-foam">{point.index}</span>
          <span className="text-xs text-mist">of 100 · {shelfWords(point.index)}</span>
          <Tag kind="measured" />
        </p>
        {ties.length > 1 ? (
          <p className="text-sm text-mist-hi">Nothing is clearly closest: {ties.map((p) => p.name).join(", ")} are almost equally far. The first is shown.</p>
        ) : null}
        {nearest && <ProductFacts p={nearest} />}
        {theirs && idea.shelf_fields && (
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Each of the six fields compared with {nearest.name}</caption>
            <thead>
              <tr className="text-xs text-mist">
                <th className="py-1 pr-2 font-normal">Field</th>
                <th className="py-1 pr-2 font-normal">This idea</th>
                <th className="py-1 pr-2 font-normal">{nearest.name}</th>
                <th className="py-1 font-normal">Match</th>
              </tr>
            </thead>
            <tbody>
              {SHELF_FIELDS.map((f) => {
                const m = point.fields![f].match;
                return (
                  <tr key={f} className="border-t border-line align-top">
                    <th scope="row" className="py-1.5 pr-2 text-xs font-medium text-mist-hi">{SHELF_FIELD_LABELS[f]}</th>
                    <td className="py-1.5 pr-2 text-foam">{idea.shelf_fields![f]}</td>
                    <td className="py-1.5 pr-2 text-mist-hi">{theirs[f]}</td>
                    <td className="py-1.5">
                      <span className={cn("rounded-full border px-2 py-0.5 text-xs", MATCH_STYLE[m])} title={`Distance ${point.fields![f].dist.toFixed(3)}`}>
                        {m}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="text-xs text-mist">
          {shelf!.measured_on ? `Sample run: copied from the measurement of ${checkedOn(shelf!.measured_on)} (${shelf!.engine}), because the embedding engine is not running.` : `Measured with ${shelf!.engine}.`} 20 means as close as two rival products are to each other.
        </p>
      </dd>
    </div>
  );
}
