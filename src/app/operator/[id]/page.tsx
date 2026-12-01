"use client";
// HIDDEN operator view for one session: see the participant's inputs live, and fill
// pending output slots (ideas, a regenerated card, the Shark Panel) in structured fields.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/client";
import { currentStep, panelIdeas, results, stepsFor } from "@/lib/flow";
import { SCORE_KEYS, type Evaluation, type IdeaFields, type Session } from "@/lib/schemas";
import { sampleEvaluation, sampleExtra, sampleIdeas, sampleRationale } from "@/lib/mock";
import { IdeaFieldsEditor, EMPTY_IDEA } from "@/components/IdeaForm";
import { Criterion } from "@/components/Rubric";
import { SharkBadge } from "@/components/PanelResults";
import { SHARKS } from "../../../../config/sharks";
import { QUESTIONS } from "../../../../config/questions";
import { CONDITIONS } from "@/lib/schemas";

const op = (s: Session, body: object) => api<Session>("/api/operator", "POST", { id: s.id, snapshot: s, ...body });

function IdeasForm({ session, count, onDone }: { session: Session; count: 1 | 3; onDone: (s: Session) => void }) {
  const [ideas, setIdeas] = useState<IdeaFields[]>(Array.from({ length: count }, () => ({ ...EMPTY_IDEA })));
  const [json, setJson] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const sample = () =>
    setIdeas(count === 3 ? sampleIdeas() : [sampleExtra(session.ideas.map((i) => i.name))]);
  const paste = () => {
    try {
      const d = JSON.parse(json);
      const list = Array.isArray(d) ? d : d.ideas ?? [d];
      setIdeas(list.slice(0, count).map((x: Partial<IdeaFields>) => ({ ...EMPTY_IDEA, ...x })));
      setError("");
    } catch {
      setError("That is not valid JSON.");
    }
  };
  async function submit() {
    setBusy(true);
    setError("");
    try {
      onDone(await op(session, count === 3 ? { action: "fill", slot: "ideas", ideas } : { action: "fill", slot: "regen", idea: ideas[0] }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={sample}>
          Insert sample (demo case)
        </button>
        <details className="w-full">
          <summary className="cursor-pointer text-sm text-muted">Paste JSON instead</summary>
          <textarea className="input mt-2 font-mono text-xs" rows={5} value={json} onChange={(e) => setJson(e.target.value)} placeholder='{"ideas":[{"name":"…","pitch":"…","target_customer":"…","problem_solved":"…","differentiation":"…","price_point":"…","method":"SCAMPER","method_detail":"…"}]}' />
          <button className="btn mt-2" onClick={paste}>
            Load JSON into the fields
          </button>
        </details>
      </div>
      <div className={`grid gap-4 ${count === 3 ? "xl:grid-cols-3" : ""}`}>
        {ideas.map((v, i) => (
          <div key={i} className="card p-4!">
            <div className="display text-xl mb-2">Card {i + 1}</div>
            <IdeaFieldsEditor value={v} onChange={(nv) => setIdeas(ideas.map((x, j) => (j === i ? nv : x)))} />
          </div>
        ))}
      </div>
      <button className="btn-primary" disabled={busy || ideas.some((i) => !i.name.trim() || !i.pitch.trim())} onClick={submit}>
        Send to participant
      </button>
      {error && <p className="text-sm text-far">{error}</p>}
    </div>
  );
}

type EvalKey = `${string}|${string}`; // ideaId|sharkId

function PanelForm({ session, onDone }: { session: Session; onDone: (s: Session) => void }) {
  const ideas = panelIdeas(session);
  const blank = () =>
    Object.fromEntries(
      ideas.flatMap((i) =>
        SHARKS.map((sh) => [`${i.id}|${sh.id}`, { shark_id: sh.id, idea_id: i.id, scores: Object.fromEntries(SCORE_KEYS.map((k) => [k, 3])), verdict: "", question: "" }]),
      ),
    ) as Record<EvalKey, Evaluation>;
  const [evals, setEvals] = useState<Record<EvalKey, Evaluation>>(blank);
  const [rationale, setRationale] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const list = Object.values(evals);
  const preview = results({ ...session, panel: { evaluations: list, recommendation: { idea_id: "", rationale: "" }, filled_by: "operator", created_at: "" } });

  function sample() {
    const next = { ...evals };
    for (const sh of SHARKS)
      sampleEvaluation(sh.id, ideas.map((i) => i.name)).forEach((e, n) => {
        next[`${ideas[n].id}|${sh.id}`] = { shark_id: sh.id, idea_id: ideas[n].id, scores: e.scores, verdict: e.verdict, question: e.tough_question };
      });
    setEvals(next);
    const top = results({ ...session, panel: { evaluations: Object.values(next), recommendation: { idea_id: "", rationale: "" }, filled_by: "operator", created_at: "" } })[0];
    setRationale(sampleRationale(top.idea.name));
  }
  const upd = (k: EvalKey, e: Partial<Evaluation>) => setEvals({ ...evals, [k]: { ...evals[k], ...e } });

  async function submit() {
    setBusy(true);
    setError("");
    try {
      onDone(await op(session, { action: "fill", slot: "panel", evaluations: list, rationale }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <button className="btn" onClick={sample}>
        Insert sample scores and verdicts
      </button>
      {ideas.map((idea) => (
        <section key={idea.id} className="space-y-3">
          <h3 className="display text-2xl border-b border-line pb-1">{idea.name}</h3>
          <div className="grid gap-3 xl:grid-cols-3">
            {SHARKS.map((sh) => {
              const k: EvalKey = `${idea.id}|${sh.id}`;
              const e = evals[k];
              return (
                <div key={sh.id} className="card p-4! space-y-2 text-sm">
                  <SharkBadge id={sh.id} compact />
                  <div className="grid grid-cols-9 gap-1 text-center text-[10px]">
                    {SCORE_KEYS.map((c) => (
                      <label key={c}>
                        <Criterion id={c}>
                          <span className="text-muted">{c}</span>
                        </Criterion>
                        <select
                          className="input px-0! py-1! text-center"
                          value={e.scores[c]}
                          onChange={(ev) => upd(k, { scores: { ...e.scores, [c]: Number(ev.target.value) } })}
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <textarea className="input" rows={3} placeholder="Verdict (2–3 sentences)" value={e.verdict} onChange={(ev) => upd(k, { verdict: ev.target.value })} />
                  <input className="input" placeholder="One tough question" value={e.question} onChange={(ev) => upd(k, { question: ev.target.value })} />
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <div className="card space-y-2">
        <div className="kicker">Ranking (computed from your scores)</div>
        <ol className="text-sm">
          {preview.map((r, i) => (
            <li key={r.idea.id}>
              {i + 1}. <b>{r.idea.name}</b> · D {r.groups.Desirability} · V {r.groups.Viability} · F {r.groups.Feasibility} · total {r.total}
            </li>
          ))}
        </ol>
        <label className="block">
          <span className="text-sm">
            Rationale for &ldquo;Focus on this first: <b className="text-gold">{preview[0]?.idea.name}</b>&rdquo; (one paragraph)
          </span>
          <textarea className="input mt-1" rows={4} value={rationale} onChange={(e) => setRationale(e.target.value)} />
        </label>
      </div>
      <button className="btn-primary" disabled={busy || !rationale.trim() || list.some((e) => !e.verdict.trim() || !e.question.trim())} onClick={submit}>
        Send verdicts to participant
      </button>
      {error && <p className="text-sm text-far">{error}</p>}
    </div>
  );
}

function OperatorView() {
  const { id } = useParams<{ id: string }>();
  const [s, setS] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Session>(`/api/session?id=${id}`).then(setS), [id]);
  useEffect(() => {
    load().catch((e) => setError(e.message));
    const t = setInterval(() => load().catch(() => {}), 2000);
    return () => clearInterval(t);
  }, [load]);

  async function act(body: object) {
    if (!s) return;
    setBusy(true);
    setError("");
    try {
      setS(await op(s, body));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!s) return <p className="text-muted">{error || "Loading…"}</p>;
  const step = currentStep(s);
  const p = s.pending;
  const regenIdea = p?.slot === "regen" ? s.ideas.find((i) => i.id === p.idea_id) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker">
            Operator · <Link href="/operator" className="underline">all sessions</Link>
          </div>
          <h1 className="display text-4xl mt-1">
            <code className="text-2xl">{s.id}</code>
          </h1>
          <p className="text-sm text-muted">
            {CONDITIONS.find((c) => c.id === s.condition)?.label} · {s.kind === "flow" ? "full flow" : "score an idea"} · now at{" "}
            <b className="text-ink">{stepsFor(s).find((x) => x.id === step)?.label}</b>
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          Source:
          {(["operator", "ai"] as const).map((src) => (
            <button key={src} className={`btn ${s.source === src ? "btn-selected" : ""}`} disabled={busy} onClick={() => act({ action: "set_source", source: src })}>
              {src === "operator" ? "Operator" : "AI"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_2fr]">
        {/* Live view of the participant's inputs */}
        <aside className="space-y-4 text-sm">
          <div className="kicker">Participant inputs (live)</div>
          {QUESTIONS.map((q, i) => (
            <div key={q.id} className="rounded-lg border border-line bg-ocean/40 p-3">
              <div className="text-xs text-muted">
                {i + 1}. {q.label}
              </div>
              <div className="whitespace-pre-wrap">{s.answers[q.id] || <em className="text-muted">…</em>}</div>
            </div>
          ))}
          {s.kind === "flow" && (
            <div className="rounded-lg border border-gold/40 bg-gold/5 p-3">
              <div className="text-xs text-muted">Problem statement {s.problem.confirmed ? "(confirmed)" : "(draft)"}</div>
              <div>{s.problem.text || <em className="text-muted">not yet</em>}</div>
            </div>
          )}
          {s.ideas.length > 0 && (
            <div className="rounded-lg border border-line p-3 space-y-1">
              <div className="text-xs text-muted">Cards</div>
              {s.ideas.map((i) => (
                <div key={i.id}>
                  {s.selected.includes(i.id) ? "✓ " : "· "}
                  {i.name} <span className="text-xs text-muted">({i.status}, by {i.origin})</span>
                </div>
              ))}
            </div>
          )}
          {s.gate3 && (
            <div className="rounded-lg border border-line p-3">
              <div className="text-xs text-muted">Gate 3</div>
              {s.gate3.decision} · {s.ideas.find((i) => i.id === s.gate3!.chosen_id)?.name}
              {s.gate3.reason && <div className="text-muted">“{s.gate3.reason}”</div>}
            </div>
          )}
        </aside>

        {/* What needs filling */}
        <section className="space-y-4">
          {!p ? (
            <div className="card text-sm text-muted">
              Nothing to fill right now. When the participant asks for ideas, a new card or the Shark Panel, the form appears here
              (this page refreshes every 2 seconds).
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gold bg-gold/10 p-4">
                <span className="display text-2xl text-gold animate-pulse">
                  ● Participant is waiting:{" "}
                  {p.slot === "ideas" ? "three ideas" : p.slot === "regen" ? `a replacement for “${regenIdea?.name}”` : "the Shark Panel"}
                </span>
                <span className="text-xs text-muted">since {new Date(p.requested_at).toLocaleTimeString()}</span>
                <button className="btn ml-auto" disabled={busy} onClick={() => act({ action: "run_ai" })}>
                  {busy ? "AI working…" : "Let the AI fill this"}
                </button>
              </div>
              {p.slot === "ideas" && (
                <>
                  <p className="text-sm">
                    Problem statement: <span className="text-gold-soft">{s.problem.text}</span>
                  </p>
                  <IdeasForm key={p.requested_at} session={s} count={3} onDone={setS} />
                </>
              )}
              {p.slot === "regen" && <IdeasForm key={p.requested_at} session={s} count={1} onDone={setS} />}
              {p.slot === "panel" && <PanelForm key={p.requested_at} session={s} onDone={setS} />}
            </>
          )}
          {error && <p className="text-sm text-far">{error}</p>}
        </section>
      </div>
    </div>
  );
}

export default function OperatorPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <OperatorView />
    </Suspense>
  );
}
