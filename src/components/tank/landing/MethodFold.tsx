"use client";
// "More about the method" on the landing page, folded away so the page leads with the journey: one
// disclosure holding the topics (the Sharks, why models agree, the course ideas, the Double Diamond,
// the models), each of which opens on its own. Closed until clicked. A link to #more, or to a topic
// inside it (#sharks, #models), opens it, and that topic too, so the nav link still lands somewhere.
import { useEffect, useRef } from "react";
import { ChevronRight } from "lucide-react";

export default function MethodFold({ id, title, note, className, children }: { id: string; title: string; note: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const reveal = () => {
      const fold = ref.current;
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (!fold || !hash) return;
      const target = hash === id ? fold : fold.querySelector<HTMLElement>(`[id="${CSS.escape(hash)}"]`);
      if (!target) return;
      fold.open = true;
      if (target instanceof HTMLDetailsElement) target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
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
