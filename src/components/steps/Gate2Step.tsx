"use client";
// GATE 2: keep, edit, discard or regenerate any card; select 1-3 for the Shark Panel.
import { ArrowRight, Check, RefreshCw, RotateCcw } from "lucide-react";
import { useState } from "react";
import { visibleIdeas } from "@/lib/flow";
import type { Session } from "@/lib/schemas";
import IdeaCard from "../IdeaCard";
import IdeaForm from "../IdeaForm";
import Generating from "../Generating";
import { generate, patch, type StepProps } from "./common";

const STATUS_LABEL: Record<string, string> = { kept: "", edited: "Edited", discarded: "Set aside", new: "" };

export default function Gate2Step({ session, onUpdate }: StepProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [regenLocal, setRegenLocal] = useState<string | null>(null); // AI source: show Generating… while the call runs

  async function run(fn: () => Promise<Session>) {
    setBusy(true);
    setError("");
    try {
      onUpdate(await fn());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ideas = visibleIdeas(session);
  const regenId = session.pending?.slot === "regen" ? session.pending.idea_id : regenLocal;
  const n = session.selected.length;
  const selectable = ideas.filter(i => i.status !== "discarded");
  const allSelected = selectable.length > 0 && selectable.every(i => session.selected.includes(i.id));

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <div className="label">Ideate · Three ideas</div>
        <h2 className="heading text-[28px] sm:text-[32px] mt-1">Which ideas face the Sharks?</h2>
        <p className="text-sm text-slate mt-2">
          Select the pitches you want the panel to review. You can edit an idea or ask for a replacement.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          className="btn"
          disabled={busy || !!session.pending || !!regenLocal || !!editing || selectable.length === 0 || selectable.length > 3 || allSelected}
          onClick={() => run(() => patch(session, { action: "select_all" }))}
        >
          {allSelected ? <><Check className="h-4 w-4" aria-hidden /> All selected</> : "Select all"}
        </button>
        <span className="text-sm text-slate" role="status">{n} of 3 selected</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {ideas.map((i, idx) => {
          if (i.id === regenId) return <Generating key={i.id} text={`Replacing “${i.name}” with a new idea.`} />;
          if (editing === i.id)
            return (
              <IdeaForm
                key={i.id}
                title={`Edit: ${i.name}`}
                initial={i}
                onCancel={() => setEditing(null)}
                onSave={(fields) => run(async () => {
                  const s = await patch(session, { action: "idea_edit", ideaId: i.id, fields });
                  setEditing(null);
                  return s;
                })}
              />
            );
          const selected = session.selected.includes(i.id);
          const discarded = i.status === "discarded";
          return (
            <IdeaCard
              key={i.id}
              idea={i}
              number={idx + 1}
              tone={selected ? "selected" : discarded ? "dim" : "default"}
              badge={STATUS_LABEL[i.status] ? <span className="chip">{STATUS_LABEL[i.status]}</span> : undefined}
            >
              {discarded ? (
                <button className="btn" disabled={busy} onClick={() => run(() => patch(session, { action: "idea_restore", ideaId: i.id }))}>
                  <RotateCcw className="h-4 w-4" aria-hidden /> Restore
                </button>
              ) : (
                <>
                  <button
                    aria-pressed={selected}
                    className={`btn w-full ${selected ? "btn-selected" : ""}`}
                    disabled={busy || (!selected && n >= 3)}
                    onClick={() => run(() => patch(session, { action: "toggle_select", ideaId: i.id }))}
                  >
                    {selected ? <><Check className="h-4 w-4" aria-hidden /> Selected for panel</> : "Select for panel"}
                  </button>
                  <button className="btn-quiet" disabled={busy} onClick={() => setEditing(i.id)}>
                    Edit
                  </button>
                  <button className="btn-quiet" disabled={busy || !!session.pending} onClick={() => {
                      setRegenLocal(i.id);
                      run(() => generate(session, "regen", i.id)).finally(() => setRegenLocal(null));
                    }}>
                    <RefreshCw className="h-4 w-4" aria-hidden /> Replace idea
                  </button>
                  <button className="btn-quiet hover:text-weak!" disabled={busy} onClick={() => run(() => patch(session, { action: "idea_discard", ideaId: i.id }))}>
                    Set aside
                  </button>
                </>
              )}
            </IdeaCard>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          className="btn-primary"
          disabled={busy || n < 1 || !!session.pending}
          onClick={() =>
            run(() => patch(session, { action: "confirm_gate2" })) // the panel screen starts the evaluation
          }
        >
          Send {n || ""} idea{n === 1 ? "" : "s"} to the Shark Panel
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        <span className="text-xs text-slate">{n === 0 ? "Select at least one idea." : `${n} of max 3 selected`}</span>
      </div>
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}
