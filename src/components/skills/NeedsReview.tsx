"use client";
// GATE 4a: review the build needs before searching. Remove, rename or add needs.
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { STAGE_LABEL } from "@/lib/skills/needs";
import { INDEX_VERSION } from "@/lib/skills/catalog";
import type { Need, Stage, SweepBlock } from "@/lib/skills/types";

export default function NeedsReview({
  initial,
  initialEdits,
  busy,
  onSearch,
  onBack,
}: {
  initial: Need[];
  initialEdits: SweepBlock["needs_edits"];
  busy: boolean;
  onSearch: (needs: Need[], edits: SweepBlock["needs_edits"], live: boolean) => void;
  onBack: () => void;
}) {
  const [needs, setNeeds] = useState<Need[]>(initial);
  const [edits, setEdits] = useState(initialEdits);
  const [live, setLive] = useState(false);
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [draft, setDraft] = useState({ name: "", stage: 1 as Stage, keywords: "" });

  useEffect(() => {
    api<{ live: boolean }>("/api/skills/status").then((r) => setLiveAvailable(r.live)).catch(() => {});
  }, []);

  const rename = (id: string, name: string) => setNeeds(needs.map((n) => (n.id === id ? { ...n, name } : n)));
  const commitRename = (id: string, name: string) => {
    const before = initial.find((n) => n.id === id)?.name;
    if (name.trim() && name !== before) setEdits([...edits.filter((e) => !(e.action === "renamed" && e.need_id === id)), { action: "renamed", need_id: id, value: name }]);
  };
  const remove = (n: Need) => {
    setNeeds(needs.filter((x) => x.id !== n.id));
    setEdits([...edits, { action: "removed", need_id: n.id, value: n.name }]);
  };
  const add = () => {
    const id = `n${Math.max(0, ...needs.map((n) => Number(n.id.slice(1)) || 0), ...edits.map((e) => Number(e.need_id.slice(1)) || 0)) + 1}`;
    const keywords = draft.keywords.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
    const n: Need = { id, stage: draft.stage, name: draft.name.trim(), keywords: keywords.length ? keywords : draft.name.toLowerCase().split(/\s+/), source: "user" };
    setNeeds([...needs, n]);
    setEdits([...edits, { action: "added", need_id: id, value: n.name }]);
    setDraft({ name: "", stage: draft.stage, keywords: "" });
  };

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <div className="label">Gate 4a · Your decision</div>
        <h2 className="heading text-[2rem] sm:text-[40px] mt-1">What will you need to build it?</h2>
        <p className="text-sm text-slate mt-2">
          We listed the build needs for your product from the six build stages, the Sharks&apos; open questions and the product itself.
          Remove, rename or add needs, then search for public helper skills.
        </p>
      </div>

      <ul className="space-y-2">
        {[...needs]
          .sort((a, b) => a.stage - b.stage)
          .map((n) => (
            <li key={n.id} className="card p-3! flex flex-wrap items-center gap-3">
              <span className="chip whitespace-nowrap">
                {n.stage} · {STAGE_LABEL[n.stage]}
              </span>
              {n.source === "shark" && <span className="chip border-ink! text-ink!">Shark</span>}
              {n.source === "trait" && <span className="chip">From product</span>}
              <input className="input flex-1 min-w-48" value={n.name} onChange={(e) => rename(n.id, e.target.value)} onBlur={(e) => commitRename(n.id, e.target.value)} />
              <span className="text-xs text-slate w-full sm:w-auto">keywords: {n.keywords.join(", ") || "–"}</span>
              <button className="btn hover:border-weak! hover:text-weak!" onClick={() => remove(n)}>
                Remove
              </button>
            </li>
          ))}
      </ul>

      <div className="card p-3! flex flex-wrap items-end gap-2 text-sm">
        <label className="flex-1 min-w-48">
          <span className="text-xs text-slate">Add a need</span>
          <input className="input mt-1" placeholder="e.g. Packaging design" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </label>
        <label>
          <span className="text-xs text-slate">Stage</span>
          <select className="input mt-1" value={draft.stage} onChange={(e) => setDraft({ ...draft, stage: Number(e.target.value) as Stage })}>
            {([1, 2, 3, 4, 5, 6] as Stage[]).map((s) => (
              <option key={s} value={s}>
                {s} · {STAGE_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex-1 min-w-48">
          <span className="text-xs text-slate">Keywords (comma-separated)</span>
          <input className="input mt-1" placeholder="packaging, design" value={draft.keywords} onChange={(e) => setDraft({ ...draft, keywords: e.target.value })} />
        </label>
        <button className="btn" disabled={!draft.name.trim()} onClick={add}>
          + Add
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button className="btn-primary" disabled={busy || needs.length === 0} onClick={() => onSearch(needs, edits, live && liveAvailable)}>
          {busy ? "Searching…" : "Search for helper skills"}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        <label
          className={`flex items-center gap-2 text-sm ${liveAvailable ? "" : "opacity-50 cursor-not-allowed"}`}
          title={liveAvailable ? "Searches GitHub for public SKILL.md files (max 8 searches, 15 s)" : "Live sweep needs a GitHub token"}
        >
          <input type="checkbox" className="accent-action" disabled={!liveAvailable} checked={live && liveAvailable} onChange={(e) => setLive(e.target.checked)} />
          Live sweep (beta)
        </label>
        <span className="text-xs text-slate">Default: cached skill index (updated {INDEX_VERSION})</span>
        <button className="btn ml-auto" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to recommendation
        </button>
      </div>
    </div>
  );
}
