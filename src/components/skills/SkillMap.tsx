"use client";
// GATE 4b: Skill Map. One row per need; the user decides every row before export unlocks.
// Third-party names and descriptions are rendered as plain React text (escaped), never HTML.
import { ArrowLeft, ArrowRight, ExternalLink, Star, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { STAGE_LABEL } from "@/lib/skills/needs";
import { isGap, isRecent, needsTermsCheck, PERMISSIVE, SHOW_TOP } from "@/lib/skills/rank";
import { sourceUrl, type Candidate, type Decision, type NeedDecision, type SweepBlock } from "@/lib/skills/types";

function Badges({ c }: { c: Candidate }) {
  return (
    <div className="flex flex-wrap gap-1 text-[12px]">
      <span className="chip"><Star className="h-3 w-3" aria-label="stars" /> {c.stars.toLocaleString()}</span>
      <span className="chip">updated {c.last_updated}</span>
      <span className="chip">{c.licence === "Unknown" ? "Licence unknown" : c.licence}</span>
      {c.official && <span className="chip border-ink! text-ink!">Official</span>}
      {c.verified_by_team && <span className="chip border-strong! text-strong!">Verified by team</span>}
      {c.has_scripts === true && <span className="chip border-weak! text-weak!"><TriangleAlert className="h-3 w-3" aria-hidden /> Contains scripts</span>}
      {c.has_scripts === "unknown" && <span className="chip">Scripts unknown</span>}
      {needsTermsCheck(c.licence) && <span className="text-ink">Check terms before commercial use.</span>}
    </div>
  );
}

const OTHER: { id: Exclude<Decision, "skill">; label: string }[] = [
  { id: "build_skill", label: "Handle in build skill" },
  { id: "expert", label: "Needs a person/expert" },
  { id: "dropped", label: "Drop this need" },
];

export default function SkillMap({
  sweep,
  decisions,
  setDecisions,
  busy,
  onConfirm,
  onBack,
}: {
  sweep: SweepBlock;
  decisions: Record<string, NeedDecision>;
  setDecisions: (d: Record<string, NeedDecision>) => void;
  busy: boolean;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const [f, setF] = useState({ official: false, permissive: false, recent: false });
  const needs = [...sweep.needs].sort((a, b) => a.stage - b.stage);
  const decided = needs.filter((n) => decisions[n.id]).length;
  const filter = (c: Candidate) => (!f.official || c.official) && (!f.permissive || PERMISSIVE.test(c.licence)) && (!f.recent || isRecent(c.last_updated));
  const set = (needId: string, d: Decision, c?: Candidate) =>
    setDecisions({ ...decisions, [needId]: { need_id: needId, decision: d, skill: c?.name ?? null, skill_url: c ? sourceUrl(c) : null } });

  const sourceLabel =
    sweep.mode === "live"
      ? `Live GitHub sweep (${sweep.searched_at ? new Date(sweep.searched_at).toLocaleString() : ""})`
      : `Cached index (updated ${sweep.index_version})`;

  return (
    <div className="space-y-5">
      <div className="max-w-3xl">
        <div className="label">Choose optional helper skills</div>
        <h2 className="heading text-[2rem] sm:text-[40px] mt-1">Skill Map</h2>
        <p className="text-sm text-slate mt-2">
          For every need, pick a helper skill or decide how to handle it. Nothing is pre-selected: this is your call.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="chip text-ink!">{sourceLabel}</span>
        {sweep.mode === "live_fallback" && <span className="chip border-ink! text-ink!">Live sweep unavailable, using cached index</span>}
      </div>
      <div role="alert" className="rounded-md border border-weak bg-weak-soft px-4 py-2 text-sm text-weak">
        Public skills are written by third parties and are not security-audited. Read a skill before installing it.
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm">
        <span className="text-slate">Filters:</span>
        {(
          [
            ["official", "Official only"],
            ["permissive", "Permissive licence only (MIT, Apache-2.0, BSD)"],
            ["recent", "Updated in the last 12 months"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="flex items-center gap-1">
            <input type="checkbox" className="accent-action" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
            {label}
          </label>
        ))}
      </div>

      <div className="space-y-3">
        {needs.map((n) => {
          const all = sweep.candidates[n.id] ?? [];
          const gap = isGap(all);
          const shown = gap ? [] : all.filter(filter).slice(0, SHOW_TOP);
          const d = decisions[n.id];
          return (
            <div key={n.id} className={`card p-4! grid gap-4 lg:grid-cols-[14rem_1fr_14rem] ${d ? "" : "border-ink border-dashed"}`}>
              <div className="space-y-1">
                <div className="text-xs text-slate">
                  Stage {n.stage} · {STAGE_LABEL[n.stage]}
                </div>
                <div className="font-semibold">{n.name}</div>
                {n.source === "shark" && <span className="chip border-ink! text-ink!">Shark</span>}
              </div>

              <div className="space-y-2">
                {gap ? (
                  <p className="text-sm text-slate italic">No public skill found</p>
                ) : shown.length === 0 ? (
                  <p className="text-sm text-slate italic">No candidates match the filters.</p>
                ) : (
                  shown.map((c) => {
                    const on = d?.decision === "skill" && d.skill_url === sourceUrl(c);
                    return (
                      <label key={sourceUrl(c)} className={`block rounded-md border p-3 cursor-pointer ${on ? "border-action bg-action-soft" : "border-rule hover:border-action"}`}>
                        <div className="flex items-start gap-2">
                          <input type="radio" className="mt-1 accent-action" name={`d-${n.id}`} checked={on} onChange={() => set(n.id, "skill", c)} />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-semibold">{c.name}</span>
                              <a href={sourceUrl(c)} target="_blank" rel="noopener noreferrer" className="text-xs text-action underline">
                                source <ExternalLink className="h-3 w-3" aria-hidden />
                              </a>
                              <span className="text-[12px] text-slate">score {c.score}</span>
                            </div>
                            <p className="text-xs text-ink">{c.description}</p>
                            <Badges c={c} />
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="space-y-1 text-sm">
                {OTHER.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" className="accent-action" name={`d-${n.id}`} checked={d?.decision === o.id} onChange={() => set(n.id, o.id)} />
                    {o.label}
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={busy || decided < needs.length} onClick={onConfirm}>
          Confirm skill map
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        <span className="text-sm text-slate">
          {decided} of {needs.length} needs decided
        </span>
        <button className="btn ml-auto" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to needs
        </button>
      </div>
    </div>
  );
}
