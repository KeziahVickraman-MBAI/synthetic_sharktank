"use client";
// Worth showcasing: high-novelty ideas with a low practicality score, kept even if not shortlisted.
// Shown on the Plan tab (as part 6) and in the printed project report.
import { Sparkles } from "lucide-react";
import { moonshots } from "@/lib/tank/practicality";
import type { TankSession } from "@/lib/tank/types";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { PlanBlock } from "./PlanSummary";

export default function Showcase({ session }: { session: TankSession }) {
  const rows = moonshots(session);
  return (
    <PlanBlock id="plan-showcase" title="Worth showcasing" note="High-novelty ideas with a low practicality score, kept even if they were not shortlisted. Useful as demonstrations or research directions.">
      {rows.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.idea.id}>
              <Panel pad="sm" className="flex h-full items-start gap-3 p-5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ocean">
                  <Sparkles className="size-4 text-foam" aria-hidden />
                </span>
                <div className="min-w-0 space-y-2">
                  <h3 className="font-semibold text-foam">{r.idea.name}</h3>
                  <p className="text-[15px] text-mist-hi">{r.idea.pitch}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="cyan">Novelty {r.novelty}/100</Badge>
                    <Badge>AI estimate {r.estimate?.score ?? "pending"}/100</Badge>
                    {r.shark !== null && <Badge tone="outline">Shark score {r.shark}/100</Badge>}
                  </div>
                  {r.estimate?.reason && <p className="text-sm text-mist">{r.estimate.reason}</p>}
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      ) : (
        <Panel pad="sm" className="text-sm text-mist">No measured moonshots in this run yet. No ideas were removed on that basis.</Panel>
      )}
    </PlanBlock>
  );
}
