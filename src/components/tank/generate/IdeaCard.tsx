"use client";
// One generated idea: name, one-line pitch and novelty index, with the rest behind "Details".
// The card sits inside NoveltyGlow, so ideas near the baseline fade and novel ones glow.
import { motion } from "motion/react";
import { Check, Sprout, Star } from "lucide-react";
import { dimsText } from "@/lib/tank/ideas";
import type { Idea } from "@/lib/tank/types";
import { useTank } from "@/components/tank/TankProvider";
import { Badge, ModelChip } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { rise } from "@/components/ui/motion";
import { NoveltyBadge, NoveltyGlow } from "@/components/ui/novelty";

export default function IdeaCard({ idea, domain, rank, showLane = false }: { idea: Idea; domain?: string | null; rank?: number | null; showLane?: boolean }) {
  const { session, act, busy } = useTank();
  const index = session.novelty?.points[idea.id]?.index;

  return (
    <motion.div variants={rise}>
      <NoveltyGlow index={index} className="dt-solid p-4 focus-within:opacity-100 hover:opacity-100">
        {showLane && (
          <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {rank ? <span className="dt-num text-xs text-mist-hi">#{rank} rarest</span> : null}
            <ModelChip provider={idea.provider} model={idea.model} demo={idea.demo} openModel={idea.open_model} />
            <Badge tone={idea.set === "platform" ? "outline" : "faded"}>{idea.set === "platform" ? "Platform" : "Baseline"}</Badge>
          </p>
        )}
        <h4 className="text-lg font-semibold text-foam">{idea.name}</h4>
        <p className="mt-1 text-[15px] text-mist-hi">{idea.pitch}</p>
        <p className="mt-2 flex items-baseline gap-2 text-xs text-mist">
          <span>Novelty index</span>
          <NoveltyBadge index={index} showWords />
        </p>

        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-mist-hi hover:text-foam">Details</summary>
          <dl className="space-y-3 pb-2 text-[15px]">
            <div>
              <dt className="dt-label">What it is</dt>
              <dd className="mt-1 text-foam">{idea.description}</dd>
            </div>
            <div>
              <dt className="dt-label">Materials</dt>
              <dd className="mt-1 text-foam">{idea.materials.join(", ")}</dd>
            </div>
            <div>
              <dt className="dt-label">Rough size</dt>
              <dd className="dt-num mt-1 text-sm text-foam">{dimsText(idea)}</dd>
            </div>
            <div>
              <dt className="dt-label">Parametric form</dt>
              <dd className="mt-1 text-foam">{idea.form}</dd>
            </div>
            {idea.analogy && (
              <div>
                <dt className="dt-label">The distant analogy</dt>
                <dd className="mt-1 text-foam">
                  {domain && (
                    <Badge tone="outline" className="mr-2" title="Picked at random by the platform, not by the model">
                      Forced domain: {domain}
                    </Badge>
                  )}
                  {idea.analogy}
                </dd>
              </div>
            )}
          </dl>
        </details>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {idea.planted ? (
            <Badge tone="cyan">
              <Check className="size-3.5" aria-hidden />
              In the tree
            </Badge>
          ) : (
            <Button size="sm" variant="secondary" disabled={busy(`plant:${idea.id}`)} onClick={() => act("plant", { ideaId: idea.id }, { key: `plant:${idea.id}` }).catch(() => {})}>
              <Sprout aria-hidden />
              Plant in the Idea Tree
            </Button>
          )}
          <Button
            size="sm"
            variant={idea.shortlisted ? "outline" : "ghost"}
            aria-pressed={idea.shortlisted}
            disabled={busy(`shortlist:${idea.id}`)}
            onClick={() => act("shortlist", { ideaId: idea.id, on: !idea.shortlisted }, { key: `shortlist:${idea.id}` }).catch(() => {})}
          >
            <Star aria-hidden />
            {idea.shortlisted ? "Shortlisted" : "Shortlist"}
          </Button>
        </div>
      </NoveltyGlow>
    </motion.div>
  );
}
