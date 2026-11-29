"use client";
import { useState } from "react";
import type { Idea } from "@/lib/schemas";
import IdeaForm from "./IdeaForm";

// Distance is always shown as a text label AND a colour, never colour alone.
export const DISTANCE: Record<string, { text: string; tag: string; bar: string }> = {
  NEAR: { text: "text-near", tag: "border-near/50 text-near bg-near/10", bar: "bg-near" },
  STRETCH: { text: "text-stretch", tag: "border-stretch/50 text-stretch bg-stretch/10", bar: "bg-stretch" },
  FAR: { text: "text-far", tag: "border-far/50 text-far bg-far/10", bar: "bg-far" },
  UNSET: { text: "text-muted", tag: "border-line text-muted", bar: "bg-muted" },
};

const SOURCE_LABEL: Record<string, string> = {
  human: "Your idea",
  hybrid: "Your idea, AI-modified",
};

function Field({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-[0.2em] text-muted">{label}</dt>
      <dd className={strong ? "text-gold-soft" : "text-ink/90"}>{value}</dd>
    </div>
  );
}

export default function IdeaCard({
  idea,
  parent,
  busy,
  onPatch,
  onTransform,
  practicalLocked,
}: {
  idea: Idea;
  practicalLocked?: boolean; // M4: feasibility moves wait for the Deliver phase
  parent?: Idea;
  busy: boolean;
  onPatch: (body: object, busyMessage?: string) => void;
  onTransform: (mode: "push_further" | "make_practical") => void;
}) {
  const [editing, setEditing] = useState(false);
  const d = DISTANCE[idea.distance];

  if (editing)
    return (
      <IdeaForm
        title={`Edit: ${idea.name}`}
        initial={idea}
        onCancel={() => setEditing(false)}
        onSave={(fields) => {
          onPatch({ action: "idea_update", fields });
          setEditing(false);
        }}
      />
    );

  return (
    <article
      className={`card relative overflow-hidden space-y-4 text-sm transition ${idea.deleted ? "opacity-40" : ""} ${
        idea.starred ? "border-gold shadow-[0_0_32px_-10px_rgb(232_181_74/0.6)]" : "hover:border-line/0 hover:ring-1 hover:ring-gold/30"
      }`}
    >
      <span className={`absolute left-0 top-0 h-full w-1 ${d.bar}`} aria-hidden="true" />

      <header className="flex items-start justify-between gap-3">
        <div>
          <h4 className="display text-3xl">
            {idea.starred && <span className="text-gold" aria-label="starred">★ </span>}
            {idea.name}
          </h4>
          <p className="text-ink/80 mt-1">{idea.pitch}</p>
        </div>
        <span className={`shrink-0 rounded border px-2 py-0.5 text-xs font-bold tracking-wider ${d.tag}`}>
          {idea.distance === "UNSET" ? "UNLABELLED" : idea.distance}
        </span>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {idea.operators.map((op) => (
          <span key={op} className="chip font-mono text-[10px]">
            {op}
          </span>
        ))}
        {SOURCE_LABEL[idea.source] && <span className="chip border-gold/40! text-gold!">{SOURCE_LABEL[idea.source]}</span>}
        {idea.edited_by_user && <span className="chip border-gold/40! text-gold!">edited by you</span>}
        {idea.version > 1 && (
          <span className="chip">
            v{idea.version} · {idea.derived_by?.replace("_", " ")} of “{parent?.name ?? "parent"}”
          </span>
        )}
      </div>

      <dl className="grid gap-3 sm:grid-cols-2">
        <Field label="Target customer" value={idea.target_customer} />
        <Field label="How it makes money" value={idea.revenue_model} />
        <Field label="Value proposition" value={idea.value_proposition} />
        <Field label="Why now" value={idea.why_now} />
      </dl>
      <dl className="space-y-3 border-t border-line pt-3">
        <Field label="Core twist" value={idea.core_twist} strong />
        <Field label="Mutation" value={idea.mutation_note} />
        <Field label="Riskiest assumption" value={idea.riskiest_assumption} />
      </dl>

      <footer className="flex flex-wrap gap-2 border-t border-line pt-3">
        {idea.deleted ? (
          <button className="btn" disabled={busy} onClick={() => onPatch({ action: "idea_restore" })}>
            Restore
          </button>
        ) : (
          <>
            <button className={`btn ${idea.starred ? "btn-selected" : ""}`} disabled={busy} onClick={() => onPatch({ action: "idea_star" })}>
              {idea.starred ? "★ Starred" : "☆ Star"}
            </button>
            <button className="btn" disabled={busy} onClick={() => onTransform("push_further")}>
              ↗ Push further
            </button>
            <button
              className="btn"
              disabled={busy || practicalLocked}
              title={practicalLocked ? "Desirability-only mode: practicality is judged in the Deliver phase" : undefined}
              onClick={() => onTransform("make_practical")}
            >
              ↘ More practical{practicalLocked && <span className="text-[10px] text-muted">(in Deliver)</span>}
            </button>
            <button className="btn" disabled={busy} onClick={() => setEditing(true)}>
              Edit
            </button>
            <button className="btn ml-auto hover:border-far/60! hover:text-far!" disabled={busy} onClick={() => onPatch({ action: "idea_delete" })}>
              Delete
            </button>
          </>
        )}
      </footer>
    </article>
  );
}
