"use client";
// The two dialogs of the Idea Tree: grow a branch (Iterate) and blend two ideas (Merge).
import { useState } from "react";
import { GitMerge, Sprout } from "lucide-react";
import { PROVIDERS, type Idea, type ProviderId, type Provocation } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { ModelMark } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/input";

export interface IterateRequest {
  instruction?: string;
  card?: Provocation;
  providers: ProviderId[];
}

/** Type a change or pick a rule-break card, choose the models, and grow one branch per model. */
export function IterateDialog({ idea, cards, lanes, defaultLanes, onClose, onSubmit }: { idea: Idea; cards: Provocation[]; lanes: ProviderId[]; defaultLanes: ProviderId[]; onClose: () => void; onSubmit: (req: IterateRequest) => void }) {
  const [mode, setMode] = useState<"type" | "card">("type");
  const [text, setText] = useState("");
  const [cardId, setCardId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ProviderId[]>(defaultLanes);
  const card = cards.find((c) => c.id === cardId) ?? null;
  const ready = chosen.length > 0 && (mode === "type" ? text.trim().length >= 3 : !!card);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle>Grow a branch from {idea.name}</DialogTitle>
        <DialogDescription>Your turn: say what should change, or play a rule-break card. The model you pick writes the new idea.</DialogDescription>

        <div className="mt-5 flex gap-2" role="group" aria-label="How to drive this branch">
          <Button size="sm" variant={mode === "type" ? "primary" : "secondary"} aria-pressed={mode === "type"} onClick={() => setMode("type")}>
            Type a change
          </Button>
          <Button size="sm" variant={mode === "card" ? "primary" : "secondary"} aria-pressed={mode === "card"} onClick={() => setMode("card")} disabled={!cards.length}>
            Pick a rule-break card
          </Button>
        </div>

        {mode === "type" ? (
          <div className="mt-4 space-y-2">
            <Label htmlFor="iterate-text">What should change?</Label>
            <Textarea id="iterate-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Make it work for two herbs side by side" maxLength={600} autoFocus />
          </div>
        ) : (
          <div className="mt-4 space-y-2" role="radiogroup" aria-label="Rule-break cards">
            {cards.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={c.id === cardId}
                onClick={() => setCardId(c.id)}
                className={cn("block w-full rounded-xl border px-4 py-3 text-left transition-colors duration-200", c.id === cardId ? "border-foam bg-ocean" : "border-line hover:bg-ocean")}
              >
                <span className="block text-[15px] font-semibold text-foam">{c.title}</span>
                <span className="mt-0.5 block text-sm text-mist-hi">{c.text}</span>
              </button>
            ))}
          </div>
        )}

        <fieldset className="mt-5">
          <legend className="text-[15px] font-medium text-foam">Which models grow it?</legend>
          <p className="mt-1 text-sm text-mist">Each model you tick grows its own branch.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PROVIDERS.map((p) => {
              const usable = lanes.includes(p.id);
              const on = chosen.includes(p.id);
              return (
                <label key={p.id} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm", on ? "border-foam bg-ocean text-foam" : "border-line text-mist-hi", !usable && "opacity-50")}>
                  <input type="checkbox" checked={on} disabled={!usable} onChange={() => setChosen((c) => (on ? c.filter((x) => x !== p.id) : [...c, p.id]))} />
                  <ModelMark provider={p.id} size={16} />
                  {p.label}
                  {!usable && <span className="text-xs text-mist">(not connected)</span>}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!ready} onClick={() => onSubmit(mode === "type" ? { instruction: text.trim(), providers: chosen } : { card: card!, providers: chosen })}>
            <Sprout aria-hidden />
            Grow {chosen.length > 1 ? `${chosen.length} branches` : "the branch"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Confirm a merge. Opened by a drag (both ideas known) or by "Merge with…" (pick the second idea here). */
export function MergeDialog({ idea, other, candidates, onClose, onSubmit }: { idea: Idea; other: Idea | null; candidates: Idea[]; onClose: () => void; onSubmit: (otherId: string, note: string) => void }) {
  const [otherId, setOtherId] = useState<string | null>(other?.id ?? null);
  const [note, setNote] = useState("");
  const picked = candidates.find((c) => c.id === otherId) ?? null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle>Merge {idea.name} with…</DialogTitle>
        <DialogDescription>The two ideas are blended into one hybrid. Both stay in the tree.</DialogDescription>

        <div className="mt-5 max-h-64 space-y-2 overflow-y-auto" role="radiogroup" aria-label="The idea to merge with">
          {candidates.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={c.id === otherId}
              onClick={() => setOtherId(c.id)}
              className={cn("block w-full rounded-xl border px-4 py-2.5 text-left transition-colors duration-200", c.id === otherId ? "border-foam bg-ocean" : "border-line hover:bg-ocean")}
            >
              <span className="block text-[15px] font-semibold text-foam">{c.name}</span>
              <span className="block text-sm text-mist-hi">{c.pitch}</span>
            </button>
          ))}
          {!candidates.length && <p className="text-sm text-mist">There is no other open idea in the tree to merge with yet.</p>}
        </div>

        <div className="mt-5 space-y-2">
          <Label htmlFor="merge-note">A note for the blend (optional)</Label>
          <Textarea id="merge-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Keep the lean of the first and the signal arm of the second" maxLength={600} />
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!picked} onClick={() => picked && onSubmit(picked.id, note.trim())}>
            <GitMerge aria-hidden />
            Merge{picked ? ` with ${picked.name}` : ""}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
