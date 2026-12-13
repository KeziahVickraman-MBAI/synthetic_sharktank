"use client";
// The one side panel of the Ideas screen: an idea in full, with its two actions (Keep, Augment with AI).
import ProductReferences from "./ProductReferences";
import { useState } from "react";
import { Sparkles, Star, Wrench } from "lucide-react";
import { TRIZ_BUILDABLE } from "../../../../config/tank/triz";
import { moonshots } from "@/lib/tank/practicality";
import { industryIn } from "../../../../config/tank/industries";
import { dimsText } from "@/lib/tank/ideas";
import type { Idea, IdeaMethods, TankSession } from "@/lib/tank/types";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { VersionTrail } from "@/components/tank/rework/Rework";
import { ModelChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Ping } from "@/components/ui/sonar";

const AI_WORDS = /\b(AI|model|learns?|learned|recognis\w*|predicts?|sensors?|senses|sensing|listens?|measures?|weighs?)\b/i;

/** The description split in two: the sentences that say what the AI does, and the rest. */
export function splitDescription(text: string): { ai: string; rest: string } {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const ai = sentences.filter((x) => AI_WORDS.test(x)).slice(0, 2);
  return { ai: ai.join(" "), rest: sentences.filter((x) => !ai.includes(x)).join(" ") || text };
}

export interface IdeaPanelProps {
  session: TankSession;
  idea: Idea | null;
  onClose: () => void;
  onKeep: (idea: Idea) => void;
  onAugment: (idea: Idea, instruction: string) => Promise<void>;
  keeping: boolean;
  augmenting: boolean;
  /** Another ideas action is in flight: Augment waits. */
  working: boolean;
  error: string | null;
}

export default function IdeaPanel({ session, idea, onClose, onKeep, onAugment, keeping, augmenting, working, error }: IdeaPanelProps) {
  const [instruction, setInstruction] = useState("");
  if (!idea) return null;
  const obvious = idea.set === "baseline";
  const industry = industryIn(session.custom_industries, idea.industry);
  const index = session.novelty?.points[idea.id]?.index;
  const { ai, rest } = splitDescription(idea.description);
  const earlier = idea.earlier ?? [];
  // A moonshot (novel, hard to build): offer the TRIZ pass first, before the free-text improve.
  const moonshot = !obvious && moonshots(session).some((r) => r.idea.id === idea.id);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="workspace-idea-panel top-0 right-0 left-auto h-dvh max-h-none w-full max-w-md translate-x-0 translate-y-0 rounded-none border-y-0 border-r-0 sm:p-6">
        <p className="dt-label">{obvious ? "Baseline answer" : (industry?.name ?? "Idea")}</p>
        <div className="mt-3 flex items-start gap-4">
          <IdeaThumb idea={idea} size={72} className={idea.shortlisted ? undefined : "[&_.dt-sonar-ring]:hidden"} />
          <div className="min-w-0">
            <DialogTitle>{idea.name}</DialogTitle>
            <DialogDescription>{idea.pitch}</DialogDescription>
          </div>
        </div>

        <ProductReferences idea={idea} />
        <dl className="mt-6 space-y-4 text-[15px]">
          <div>
            <dt className="dt-label">What it is</dt>
            <dd className="mt-1 text-foam">{rest}</dd>
          </div>
          {ai && (
            <div>
              <dt className="dt-label">What the AI does</dt>
              <dd className="mt-1 text-foam">{ai}</dd>
            </div>
          )}
          <div>
            <dt className="dt-label">Size</dt>
            <dd className="dt-num mt-1 text-sm text-foam">{dimsText(idea)}</dd>
          </div>
          <div>
            <dt className="dt-label">Novelty</dt>
            <dd className="mt-1">
              <NoveltyBadge index={index} showWords />
            </dd>
          </div>
        </dl>
        {idea.methods && <IdeaMethodsList methods={idea.methods} reworked={earlier.length > 0} />}
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mist">
          <ModelChip provider={idea.provider} model={idea.model} demo={idea.demo} />
          {earlier.length > 0 && <span>Version {earlier.length + 1}: reworked {earlier.length === 1 ? "once" : `${earlier.length} times`}.</span>}
        </p>
        <VersionTrail session={session} idea={idea} className="mt-4" />

        {obvious ? (
          <p className="mt-6 border-t border-line pt-6 text-[15px] text-mist-hi">This is the yardstick: the idea a model gives when it is simply asked. Novelty is measured as the distance from answers like this one.</p>
        ) : (
          <div className="mt-6 space-y-6 border-t border-line pt-6">
            <Button variant={idea.shortlisted ? "outline" : "secondary"} className="phone-app-hide" aria-pressed={idea.shortlisted} disabled={keeping} onClick={() => onKeep(idea)}>
              <Star className={idea.shortlisted ? "fill-current" : undefined} aria-hidden />
              {idea.shortlisted ? "Kept" : "Keep"}
            </Button>
            <div className={moonshot ? "space-y-2 rounded-lg border border-line bg-ocean p-4" : "space-y-2"}>
              {moonshot && <p className="text-sm text-mist-hi"><span className="font-medium text-foam">A moonshot:</span> novel, but hard to build. TRIZ can resolve what makes it hard without losing what makes it new.</p>}
              <Button variant={moonshot ? "primary" : "outline"} disabled={working} onClick={() => void onAugment(idea, TRIZ_BUILDABLE)}>
                {augmenting ? <Ping /> : <Wrench aria-hidden />}
                {augmenting ? "Improving…" : "Make it buildable (TRIZ)"}
              </Button>
            </div>
            <details><summary className="cursor-pointer text-sm font-medium text-mist-hi">Improve this idea (optional)</summary>
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void onAugment(idea, instruction).then(() => setInstruction(""));
              }}
            >
              <Label htmlFor="augment-instruction">Improve this idea</Label>
              <Input id="augment-instruction" value={instruction} maxLength={300} placeholder="Optional: say what to change" disabled={augmenting} onChange={(e) => setInstruction(e.target.value)} />
              <Button type="submit" variant="secondary" disabled={working}>
                {augmenting ? <Ping /> : <Sparkles aria-hidden />}
                {augmenting ? "Improving…" : "Improve idea"}
              </Button>
              <p className="text-sm text-mist">The improved version takes this idea&rsquo;s place. The earlier version is kept in the log.</p>
            </form></details>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm text-coral">
            {error}
          </p>
        )}
        {/* Phone app: Keep stays at the foot of the sheet while the idea scrolls. */}
        {!obvious && (
          <div className="phone-app-only phone-sheet-footer">
            <Button variant={idea.shortlisted ? "secondary" : "primary"} className="w-full" aria-pressed={idea.shortlisted} disabled={keeping} onClick={() => onKeep(idea)}>
              <Star className={idea.shortlisted ? "fill-current" : undefined} aria-hidden />
              {idea.shortlisted ? "Kept: tap to remove" : "Keep this idea"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The frameworks behind a board idea: what the engine handed the model, and what the model said it did with them. */
function IdeaMethodsList({ methods: m, reworked }: { methods: IdeaMethods; reworked: boolean }) {
  const rows: { label: string; text: string; note?: string }[] = [];
  if (m.analogy) rows.push({ label: "Borrowed from", text: m.analogy, note: "forced distant analogy" });
  if (m.move || m.seed) rows.push({ label: "Antialgorithm move", text: m.move ?? m.seed!, note: m.move && m.seed ? `seed: ${m.seed}` : undefined });
  if (m.triz) rows.push({ label: `TRIZ principle ${m.triz}`, text: [m.contradiction, m.triz_use].filter(Boolean).join(" ") || "Handed to the model to resolve the brief's contradiction." });
  if (m.innovation) rows.push({ label: "Ten Types of Innovation", text: m.innovation, note: "where the new part lies" });
  if (!rows.length) return null;
  return (
    <details className="mt-6 rounded-lg border border-line bg-ocean p-4" open>
      <summary className="cursor-pointer text-sm font-medium text-foam">Frameworks behind this idea{reworked ? " (first version)" : ""}</summary>
      <dl className="mt-3 space-y-3 text-sm">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="dt-label">{r.label}</dt>
            <dd className="mt-1 text-foam">{r.text}</dd>
            {r.note && <dd className="mt-0.5 text-xs text-mist">{r.note}</dd>}
          </div>
        ))}
      </dl>
    </details>
  );
}
