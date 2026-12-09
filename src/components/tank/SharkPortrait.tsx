// A Shark's picture on a quiet tile, and the picture with the name and role beside it.
// The one place Shark images are placed: use these on every screen that shows a Shark.
import Image from "next/image";
import { tankShark } from "../../../config/tank/sharks";
import { cn } from "@/lib/utils";
import { FinMark } from "./Fin";

/**
 * The picture animates on hover (globals.css, "Shark hover"): one quick swim with a ripple, then a
 * gentle bob while the pointer stays; Snarks' fin breaks the surface instead. Hovering anything
 * marked `dt-shark-host` (a badge, a card) sets it off too. Still under reduced motion.
 */
export function SharkPortrait({ id, size = 64, className }: { id: string; size?: number; className?: string }) {
  const sh = tankShark(id);
  return (
    <span className={cn("dt-shark grid shrink-0 place-items-center overflow-hidden rounded-xl bg-ocean", className)} style={{ width: size, height: size }}>
      <span aria-hidden className="dt-shark-ripple" />
      {sh.image ? (
        <Image src={sh.image} alt={sh.alt} width={size} height={size} sizes={`${size}px`} className="dt-shark-img object-contain" style={{ width: size * 0.86, height: size * 0.86 }} />
      ) : (
        <span role="img" aria-label={sh.alt} className="grid place-items-center">
          <span style={{ width: size * 0.5, height: size * 0.5 }} className={cn("dt-shark-fin block", sh.contrarian ? "text-coral" : "text-mist")}>
            <FinMark className="size-full" />
          </span>
        </span>
      )}
    </span>
  );
}

/** Picture, name and role in a row. `focus` adds the one-line description of what the Shark looks at. */
export function SharkBadge({ id, size = 56, focus = false, className }: { id: string; size?: number; focus?: boolean; className?: string }) {
  const sh = tankShark(id);
  return (
    <div className={cn("dt-shark-host flex items-center gap-3", className)}>
      <SharkPortrait id={id} size={size} />
      <div className="min-w-0">
        <div className="leading-tight font-semibold text-foam">{sh.name}</div>
        <div className={cn("text-sm", sh.contrarian ? "text-coral" : "text-mist")}>{sh.role}</div>
        {focus && <div className="mt-1 text-sm text-mist">{sh.focus}</div>}
      </div>
    </div>
  );
}
