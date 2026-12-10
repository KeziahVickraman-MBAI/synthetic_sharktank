"use client";
// A small picture of an idea's 3D model, used in the tree, the map, the panel and the report.
// Props are part of the shared contract: { idea, size?, className? }.
// Built model: its rendered image. No model yet: a quiet "forming" tile with the idea's initials.
// A model that could not be built: a small warning mark.
import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import type { Idea } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { getThumbDataUrl } from "./three/thumbs";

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
  const hash = idea.model3d?.hash ?? null;
  const failed = !!idea.model3d?.error;
  const forming = !idea.model3d;
  const [shot, setShot] = useState<{ hash: string; url: string } | null>(null);

  useEffect(() => {
    if (!hash) return;
    let off = false;
    void getThumbDataUrl(hash, size).then((url) => {
      if (!off && url) setShot({ hash, url });
    });
    return () => {
      off = true;
    };
  }, [hash, size]);

  const url = shot && shot.hash === hash ? shot.url : null;
  const label = failed ? `${idea.name}: the 3D model could not be built` : forming ? `${idea.name}: 3D model forming` : `${idea.name}: 3D model`;
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-ocean/50", className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      {url ? (
        // A data URL drawn in the browser: there is nothing for next/image to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" width={size} height={size} className="size-full object-contain" draggable={false} />
      ) : (
        <span className="dt-num font-semibold text-mist-hi" style={{ fontSize: Math.max(11, size * 0.26) }}>
          {initials(idea.name)}
        </span>
      )}
      {forming && <span className="dt-sonar-ring absolute inset-2 rounded-full border border-mist/40" aria-hidden />}
      {failed && <TriangleAlert className="absolute right-1 bottom-1 text-coral" style={{ width: Math.max(12, size * 0.22), height: Math.max(12, size * 0.22) }} aria-hidden />}
    </span>
  );
}
