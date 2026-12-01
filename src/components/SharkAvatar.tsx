import { Megaphone, Package, ShoppingCart } from "lucide-react";
import { SHARKS } from "../../config/sharks";

const ICON = { ecommerce: ShoppingCart, opsfin: Package, market: Megaphone } as const;

export function SharkAvatar({ id, size = "md" }: { id: string; size?: "sm" | "md" }) {
  const Icon = ICON[id as keyof typeof ICON] ?? ShoppingCart;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-ink text-paper ${size === "sm" ? "h-8 w-8" : "h-10 w-10"}`}>
      <Icon className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
    </span>
  );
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
