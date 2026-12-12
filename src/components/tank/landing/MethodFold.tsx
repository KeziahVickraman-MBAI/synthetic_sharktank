"use client";
// Shared resource disclosure. Hash links reveal the target and all enclosing topics,
// including when a previously visited topic has since been closed.
import { useEffect, useRef } from "react";
import { ChevronRight } from "lucide-react";

export default function MethodFold({ id, title, note, className, children }: { id: string; title: string; note: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const reveal = () => {
      const fold = ref.current;
      let hash: string;
      try { hash = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      if (!fold || !hash) return;
      const target = hash === id ? fold : fold.querySelector<HTMLElement>(`[id="${CSS.escape(hash)}"]`);
      if (!target) return;
      fold.open = true;
      let ancestor: HTMLElement | null = target;
      while (ancestor && ancestor !== fold) {
        if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
        ancestor = ancestor.parentElement;
      }
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    };
    reveal();
    const revisit = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link?.getAttribute("href")?.startsWith("#")) requestAnimationFrame(reveal);
    };
    window.addEventListener("hashchange", reveal);
    document.addEventListener("click", revisit);
    return () => {
      window.removeEventListener("hashchange", reveal);
      document.removeEventListener("click", revisit);
    };
  }, [id]);

  return (
    <details ref={ref} id={id} className={`group/fold scroll-mt-8 ${className ?? ""}`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-lg py-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-6 shrink-0 text-mist transition-transform duration-200 ease-out group-open/fold:rotate-90 motion-reduce:transition-none" aria-hidden />
        <span className="min-w-0">
          <h2 className="text-2xl sm:text-3xl">{title}</h2>
          <span className="mt-1 block text-[15px] text-mist">{note}</span>
        </span>
      </summary>
      <div className="mt-6 border-t border-line">{children}</div>
    </details>
  );
}
