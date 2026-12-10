"use client";
// The selected idea: what it is, how novel it measured, who drove it and with what, and every
// action as a button (iterate, mutate, merge, prune or restore, shortlist).
import Link from "next/link";
import { ArrowRight, Dices, GitMerge, Scissors, Sprout, Star, Undo2, X } from "lucide-react";
import { MAX_SHORTLIST } from "@/lib/tank/actions";
import { OP_LABEL, dimsText } from "@/lib/tank/ideas";
import type { Idea, NoveltyPoint } from "@/lib/tank/types";
import IdeaThumb from "@/components/tank/IdeaThumb";
import { Badge, ModelChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Panel } from "@/components/ui/panel";
import { Ping } from "@/components/ui/sonar";
import { DriverChip } from "./TreeCanvas";

export interface NodePanelProps {
  idea: Idea;
  point: NoveltyPoint | undefined;
  parents: Idea[];
  /** The ideas grown from this one. */
  grown: Idea[];
  /** On a pruned branch (pruned itself, or grown only from pruned ideas). */
  shut: boolean;
  /** The pruned ideas that keep this branch closed. */
  prunedBy: Idea[];
  shortlistCount: number;
  /** Looking at an earlier step: actions are switched off. */
  readOnly: boolean;
  growing: boolean;
  working: boolean;
  error: string | null;
  studioHref: string;
  onSelect: (id: string | null) => void;
  onIterate: () => void;
  onMutate: () => void;
  onMerge: () => void;
  onPrune: () => void;
  onRestore: () => void;
  onShortlist: (on: boolean) => void;
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="dt-label">{label}</p>
      <div className="mt-1.5 text-[15px] text-mist-hi">{children}</div>
    </div>
  );
}

export default function NodePanel(p: NodePanelProps) {
  const { idea, point } = p;
  const full = p.shortlistCount >= MAX_SHORTLIST && !idea.shortlisted;
  const off = p.readOnly || p.growing || p.working;
  const names = p.parents.map((x) => x.name).join(" and ");

  return (
    <Panel tone="solid" pad="none" className="flex max-h-[80vh] flex-col" aria-label={`Selected idea: ${idea.name}`} role="region">
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="flex items-start gap-3">
          <IdeaThumb idea={idea} size={72} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl text-foam">{idea.name}</h2>
            <p className="mt-1 text-[15px] text-mist-hi">{idea.pitch}</p>
          </div>
          <button type="button" onClick={() => p.onSelect(null)} className="grid size-9 shrink-0 place-items-center rounded-lg text-mist hover:bg-ocean hover:text-foam" aria-label="Close this idea">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ModelChip provider={idea.provider} model={idea.model} demo={idea.demo} openModel={idea.open_model} />
          {idea.seed && <Badge>Seed</Badge>}
          {idea.shortlisted && <Badge tone="outline">Shortlisted</Badge>}
          {idea.pruned ? <Badge tone="coral">Pruned</Badge> : p.shut ? <Badge tone="coral">On a pruned branch</Badge> : null}
        </div>

        <Section label="Novelty">
          <NoveltyBadge index={point?.index} showWords />
          <span className="dt-num ml-1 text-xs text-mist">/ 100</span>
          {point && <span className="mt-1 block text-sm text-mist">{point.dist.toFixed(2)} from the centre of the baseline ideas. A typical baseline idea scores about 20.</span>}
        </Section>

        <Section label="Who drove it">
          <DriverChip idea={idea} />
          <span className="mt-2 block">
            {idea.op === "generate" && "Generated from the brief, the rule-break card and the forced analogy."}
            {idea.op === "iterate" && idea.card && (
              <>
                Rule-break card played on {names}: <strong className="text-foam">{idea.card.title}.</strong> {idea.card.text}
              </>
            )}
            {idea.op === "iterate" && !idea.card && <>A typed change to {names}:</>}
            {idea.op === "mutate" && <>A random wild twist on {names}:</>}
            {idea.op === "merge" && <>A blend of {names}:</>}
          </span>
          {idea.instruction && !(idea.card && idea.instruction === idea.card.title) && <span className="mt-1 block border-l-2 border-line-strong pl-3 text-foam">“{idea.instruction}”</span>}
        </Section>

        {idea.change && <Section label="What changed">{idea.change}</Section>}

        {(p.parents.length > 0 || p.grown.length > 0) && (
          <Section label="Where it sits">
            {p.parents.length > 0 && (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-mist">{OP_LABEL[idea.op]} from</span>
                {p.parents.map((x) => (
                  <Button key={x.id} size="sm" variant="outline" onClick={() => p.onSelect(x.id)}>
                    {x.name}
                  </Button>
                ))}
              </span>
            )}
            {p.grown.length > 0 && (
              <span className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-sm text-mist">Grew into</span>
                {p.grown.map((x) => (
                  <Button key={x.id} size="sm" variant="outline" onClick={() => p.onSelect(x.id)}>
                    {x.name}
                  </Button>
                ))}
              </span>
            )}
          </Section>
        )}

        <Section label="Description">{idea.description}</Section>
        <Section label="Materials">{idea.materials.join(", ")}</Section>
        <Section label="Size">
          <span className="dt-num text-sm">{dimsText(idea)}</span>
        </Section>
        <Section label="Form">{idea.form}</Section>
        {idea.analogy && <Section label="Analogy">{idea.analogy}</Section>}
      </div>

      <div className="space-y-3 border-t border-line p-5">
        {p.error && (
          <p role="alert" className="rounded-lg border border-coral/50 bg-coral-soft px-3 py-2 text-sm text-foam">
            {p.error}
          </p>
        )}
        {p.readOnly && <p className="text-sm text-mist">You are looking at an earlier step. Go back to now to change the tree.</p>}
        {p.growing && (
          <p className="flex items-center gap-2 text-sm text-mist" role="status">
            <Ping /> A branch is growing.
          </p>
        )}
        {p.shut && !p.readOnly ? (
          <>
            <p className="text-sm text-mist">This branch is closed{p.prunedBy.length ? ` (pruned at ${p.prunedBy.map((x) => x.name).join(", ")})` : ""}. Restore it to keep growing from here. Nothing was deleted.</p>
            <Button variant="primary" className="w-full" disabled={off} onClick={p.onRestore}>
              <Undo2 aria-hidden />
              Restore this branch
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" className="w-full" disabled={off || p.shut} onClick={p.onIterate}>
              <Sprout aria-hidden />
              Iterate
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={off || p.shut} onClick={p.onMutate} title="Grow a branch with a random wild twist">
                <Dices aria-hidden />
                Mutate
              </Button>
              <Button disabled={off || p.shut} onClick={p.onMerge}>
                <GitMerge aria-hidden />
                Merge with…
              </Button>
              <Button disabled={off || full} onClick={() => p.onShortlist(!idea.shortlisted)} aria-pressed={idea.shortlisted}>
                <Star aria-hidden />
                {idea.shortlisted ? "Remove" : "Shortlist"}
              </Button>
              <Button variant="danger" disabled={off || p.shut} onClick={p.onPrune} title="Close this branch as a dead end (Delete key). It stays visible and can be restored.">
                <Scissors aria-hidden />
                Prune
              </Button>
            </div>
          </>
        )}
        <p className="flex items-center justify-between gap-3 text-sm text-mist">
          <span>
            Shortlist: <span className="dt-num text-foam">{p.shortlistCount}</span> of {MAX_SHORTLIST}
            {full ? ". Remove one to add this idea." : ""}
          </span>
          <Link href={p.studioHref} className="dt-link inline-flex min-h-11 items-center gap-1">
            Prototype stage
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </p>
      </div>
    </Panel>
  );
}
