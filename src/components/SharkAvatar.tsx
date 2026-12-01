import Image from "next/image";
import { SHARKS } from "../../config/sharks";

const AVATARS = {
  ecommerce: { src: "/sharks/mei-lin-v1.png", alt: "Mei Lin, a cute blue shark holding a shopping bag" },
  opsfin: { src: "/sharks/arjun-v1.png", alt: "Arjun, a cute teal shark with glasses holding a gold dollar coin" },
  market: { src: "/sharks/sofia-v1.png", alt: "Sofia, a cute lavender shark holding a heart speech bubble" },
} as const;
const SIZES = { sm: 48, md: 80, lg: 160 } as const;

export function SharkAvatar({ id, size = "md" }: { id: string; size?: keyof typeof SIZES }) {
  const avatar = AVATARS[id as keyof typeof AVATARS] ?? AVATARS.ecommerce;
  const dimension = SIZES[size];
  return <Image src={avatar.src} alt={avatar.alt} width={dimension} height={dimension} sizes={`${dimension}px`} className="shrink-0 object-contain" style={{ width: dimension, height: dimension }} />;
}

export function SharkBadge({ id, compact }: { id: string; compact?: boolean }) {
  const sh = SHARKS.find((s) => s.id === id)!;
  return (
    <div className="flex items-center gap-3">
      <SharkAvatar id={id} size={compact ? "sm" : "md"} />
      <div className="min-w-0">
        <div className="font-semibold leading-tight">{sh.name}</div>
        <div className="text-sm text-slate">{sh.role}</div>
        {!compact && <div className="text-sm text-slate">{sh.focus}</div>}
      </div>
    </div>
  );
}
