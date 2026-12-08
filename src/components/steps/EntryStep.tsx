"use client";
// SCORE AN IDEA: enter ideas made outside the tool (human-only or plain ChatGPT)
// so they face exactly the same Shark Panel and DVF rubric.
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import type { Session } from "@/lib/schemas";
import IdeaCard from "../IdeaCard";
import IdeaForm from "../IdeaForm";
import { patch, type StepProps } from "./common";

export default function EntryStep({ session, onUpdate }: StepProps) {
  const [adding, setAdding] = useState(session.ideas.length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <div className="label">Ideate · Your ideas</div>
        <h2 className="heading text-[2rem] sm:text-[40px] mt-1">Enter your ideas</h2>
        <p className="text-sm text-slate mt-2">
          Add one to three product ideas, exactly as they were written. They face the same Shark Panel and rubric as ideas from our tool.
          Only name and pitch are required; leave the rest empty if the original idea did not cover it.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {session.ideas.map((i, n) => (
          <IdeaCard key={i.id} idea={i} number={n + 1}>
            <button className="btn" disabled={busy} onClick={() => run(() => patch(session, { action: "remove_idea", ideaId: i.id }))}>
              Remove
            </button>
          </IdeaCard>
        ))}
      </div>
      {adding ? (
        <div className="max-w-2xl">
          <IdeaForm
            title={`Idea ${session.ideas.length + 1}`}
            showMethod={false}
            onCancel={session.ideas.length ? () => setAdding(false) : undefined}
            onSave={(fields) =>
              run(async () => {
                const s = await patch(session, { action: "add_idea", fields: { ...fields, method: "Entered for scoring", method_detail: "" } });
                setAdding(false);
                return s;
              })
            }
          />
        </div>
      ) : (
        session.ideas.length < 3 && (
          <button className="btn" onClick={() => setAdding(true)}>
            + Add an idea
          </button>
        )
      )}
      <div>
        <button className="btn-primary" disabled={busy || session.ideas.length === 0} onClick={() => run(() => patch(session, { action: "confirm_entry" }))}>
          Send to the Shark Panel
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}
