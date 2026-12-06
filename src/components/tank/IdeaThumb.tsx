"use client";
// A small picture of an idea's 3D model, used in the tree, the map, the panel and the report.
// Props are part of the shared contract: { idea, size?, className? }.
// Until the idea has a built model this shows a quiet "forming" tile with the idea's initials.
import type { Idea } from "@/lib/tank/types";
import { cn } from "@/lib/utils";

export interface IdeaThumbProps {
  idea: Idea;
  size?: number;
  className?: string;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

export default function IdeaThumb({ idea, size = 72, className }: IdeaThumbProps) {
  const forming = !idea.model3d;
  return (
    <span
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-ocean/50", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={forming ? `${idea.name}: 3D model forming` : `${idea.name}: 3D model`}
    >
      <span className="dt-num font-semibold text-mist-hi" style={{ fontSize: Math.max(11, size * 0.26) }}>
        {initials(idea.name)}
      </span>
      {forming && <span className="dt-sonar-ring absolute inset-2 rounded-full border border-mist/40" aria-hidden />}
    </span>
  );
}
