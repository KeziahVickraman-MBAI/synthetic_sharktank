"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { BLOCK_KEYS, type BaselineModel, type Session } from "@/lib/schemas";
import IdeaCard, { DISTANCE } from "./IdeaCard";
import IdeaForm from "./IdeaForm";
import { isActive } from "@/lib/diamond";

const BLOCK_LABELS: Record<string, string> = {
  customer: "Customer",
  value_proposition: "Value proposition",
  channel: "Channel",
  revenue_model: "Revenue model",
  key_resources: "Key resources",
  partners: "Partners",
  cost_structure: "Cost structure",
};

const GROUP_TEXT: Record<string, string> = {
  NEAR: "Recombines what already exists. Could start next month.",
  STRETCH: "Bends a rule of the industry.",
  FAR: "Redefines what the business is.",
  UNSET: "Not yet labelled.",
};

export default function IdeasStep({ session, onUpdate }: { session: Session; onUpdate: (s: Session) => void }) {
  const [busy, setBusy] = useState<string | null>(null); // message while an AI call runs
  const [error, setError] = useState("");
  const [editingBaseline, setEditingBaseline] = useState<BaselineModel | null>(null);
  const [adding, setAdding] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);

  async function run(message: string, fn: () => Promise<Session>) {
    setBusy(message);
    setError("");
    try {
      onUpdate(await fn());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const patch = (body: object) => api<Session>("/api/session", "PATCH", { id: session.id, ...body });
  const b = session.baseline;
  const visible = session.ideas.filter((i) => showDeleted || !i.deleted);
  const deletedCount = session.ideas.filter((i) => i.deleted).length;
  const groups = ["NEAR", "STRETCH", "FAR", "UNSET"] as const;

  return (
    <div className="space-y-12">
      {/* ---------- The problem these ideas must answer (M1) ---------- */}
      {session.define?.confirmed && (
        <div className="rounded-xl border border-gold/40 bg-gold/5 p-5">
          <div className="kicker">The problem we&apos;re solving</div>
          <p className="display text-3xl mt-2 normal-case! tracking-normal! leading-tight text-gold-soft">{session.define.chosen}</p>
        </div>
      )}
      {isActive(session, "desirability_only") && (
        <p className="text-xs text-muted -mt-8">
          <span className="chip border-near/50! text-near! mr-2">Desirability only</span>
          In this phase ideas are shaped only by what customers would want. Cost, feasibility and viability are judged later, in Deliver.
        </p>
      )}

      {/* ---------- Step 1 of the technique: baseline building blocks ---------- */}
      <section className="space-y-5">
        <div>
          <div className="kicker">Business Model Mutation</div>
          <h2 className="display text-5xl mt-1">Break it down. Mutate it.</h2>
          <p className="text-sm text-muted mt-2 max-w-2xl">
            First we map the {session.path === "A" ? "current business" : "most obvious business for your profile"} as seven
            building blocks. Then we mutate the blocks with operators like <em>invert who pays</em> or <em>servitise</em> to get
            ideas from NEAR to FAR.
          </p>
        </div>

        {!b ? (
          <button
            className="btn-primary"
            disabled={!!busy}
            onClick={() => run("Mapping the baseline model…", () => api("/api/generate/baseline", "POST", { id: session.id }))}
          >
            Map the baseline model
          </button>
        ) : editingBaseline ? (
          <div className="card space-y-3">
            <input
              className="input display text-2xl"
              value={editingBaseline.title}
              onChange={(e) => setEditingBaseline({ ...editingBaseline, title: e.target.value })}
            />
            {BLOCK_KEYS.map((k) => (
              <label key={k} className="block text-sm">
                <span className="kicker">{BLOCK_LABELS[k]}</span>
                <textarea
                  className="input mt-1"
                  rows={2}
                  value={editingBaseline[k]}
                  onChange={(e) => setEditingBaseline({ ...editingBaseline, [k]: e.target.value })}
                />
              </label>
            ))}
            <div className="flex gap-2">
              <button
                className="btn-primary"
                onClick={() =>
                  run("Saving…", async () => {
                    const s = await patch({ action: "set_baseline", baseline: editingBaseline });
                    setEditingBaseline(null);
                    return s;
                  })
                }
              >
                Save baseline
              </button>
              <button className="btn" onClick={() => setEditingBaseline(null)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-muted">Baseline</div>
                <div className="display text-3xl">{b.title}</div>
              </div>
              <div className="flex gap-2">
                <button className="btn" disabled={!!busy} onClick={() => setEditingBaseline(b)}>
                  Edit
                </button>
                <button
                  className="btn"
                  disabled={!!busy}
                  onClick={() => run("Re-mapping the baseline model…", () => api("/api/generate/baseline", "POST", { id: session.id }))}
                >
                  Rebuild
                </button>
              </div>
            </div>
            <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4 text-sm">
              {BLOCK_KEYS.map((k) => (
                <div key={k} className="bg-surface p-3">
                  <div className="kicker text-[10px]!">{BLOCK_LABELS[k]}</div>
                  <div className="mt-1 text-ink/90">{b[k]}</div>
                </div>
              ))}
              <div className="bg-surface-2 p-3">
                <div className="kicker text-[10px]!">Mutation operators</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {["Segment", "Invert who pays", "Distant analogy", "Bundle / unbundle", "Blessing in disguise", "Servitise", "Shift customer"].map((o) => (
                    <span key={o} className="chip text-[10px]">
                      {o}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {b && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="btn-primary"
              disabled={!!busy}
              onClick={() =>
                run("Mutating the baseline into ideas… usually 30–90 seconds.", () =>
                  api("/api/generate/ideas", "POST", { id: session.id }),
                )
              }
            >
              {session.ideas.some((i) => i.source === "platform") ? "Mutate another batch" : "Mutate into ideas →"}
            </button>
            <button className="btn" disabled={!!busy} onClick={() => setAdding(true)}>
              + Add my own idea
            </button>
            {deletedCount > 0 && (
              <label className="text-xs text-muted flex items-center gap-1 ml-auto">
                <input type="checkbox" className="accent-gold" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} />
                Show deleted ({deletedCount})
              </label>
            )}
          </div>
        )}
      </section>

      {busy && (
        <p className="flex items-center gap-2 text-sm text-gold">
          <span className="h-2 w-2 rounded-full bg-gold animate-ping" />
          {busy}
        </p>
      )}
      {error && <p className="text-sm text-far">{error}</p>}

      {adding && (
        <IdeaForm
          title="Add my own idea"
          onCancel={() => setAdding(false)}
          onSave={(fields) =>
            run("Saving…", async () => {
              const s = await patch({ action: "idea_add", fields });
              setAdding(false);
              return s;
            })
          }
        />
      )}

      {/* ---------- Idea cards grouped by distance ---------- */}
      {groups.map((g) => {
        const list = visible.filter((i) => i.distance === g);
        if (list.length === 0) return null;
        return (
          <section key={g} className="space-y-4">
            <div className="flex items-baseline gap-3 border-b border-line pb-2">
              <h3 className={`display text-3xl ${DISTANCE[g].text}`}>{g === "UNSET" ? "Unlabelled" : g}</h3>
              <span className="text-sm text-muted">{GROUP_TEXT[g]}</span>
              <span className="ml-auto text-sm text-muted">{list.length}</span>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((idea) => (
                <IdeaCard
                  key={idea.id}
                  idea={idea}
                  parent={session.ideas.find((p) => p.id === idea.parent_id)}
                  busy={!!busy}
                  practicalLocked={isActive(session, "desirability_only")}
                  onPatch={(body, msg) => run(msg ?? "Saving…", () => patch({ ideaId: idea.id, ...body }))}
                  onTransform={(mode) =>
                    run(
                      mode === "push_further" ? `Pushing “${idea.name}” further…` : `Making “${idea.name}” more practical…`,
                      () => api("/api/idea/transform", "POST", { id: session.id, ideaId: idea.id, mode }),
                    )
                  }
                />
              ))}
            </div>
          </section>
        );
      })}

      {session.ideas.some((i) => !i.deleted) && (
        <div className="card text-center border-dashed">
          <div className="kicker">Next round</div>
          <div className="display text-3xl mt-1">The Tank opens soon</div>
          <p className="text-sm text-muted mt-1">Star your favourites. In the next build, these ideas face the panel of AI sharks.</p>
        </div>
      )}
    </div>
  );
}
