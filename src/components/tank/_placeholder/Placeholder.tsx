"use client";
// Shown until a stage's own screen is built (BUILD.md section 6).
import type { StageId } from "@/lib/tank/flow";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { Panel } from "@/components/ui/panel";

export default function Placeholder({ stage }: { stage: StageId }) {
  return (
    <div className="space-y-10">
      <StageHeader stage={stage} />
      <Panel>This stage is being built.</Panel>
      <StageNext from={stage} />
    </div>
  );
}
