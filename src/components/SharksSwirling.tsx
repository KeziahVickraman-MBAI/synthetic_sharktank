"use client";
// Shark Panel waiting state: three fins circling in a pool. Looks the same whether the
// AI or the Wizard-of-Oz operator is filling the panel.
import Fin from "./Fin";

export default function SharksSwirling({ text }: { text: string }) {
  return (
    <div className="card flex flex-col items-center gap-5 py-14 text-center" role="status" aria-live="polite">
      <div className="relative h-44 w-44" aria-hidden="true">
        {/* the pool: soft ripples */}
        <span className="absolute inset-0 rounded-full border border-rule bg-sheet" />
        <span className="absolute inset-6 rounded-full border border-ink/30 animate-[ripple_2.4s_ease-out_infinite] motion-reduce:animate-none" />
        <span className="absolute inset-12 rounded-full border border-ink/30 animate-[ripple_2.4s_ease-out_0.8s_infinite] motion-reduce:animate-none" />
        {/* three fins on one rotating ring */}
        <div className="absolute inset-0 animate-[spin_4.5s_linear_infinite] motion-reduce:animate-none">
          {[0, 120, 240].map((deg, i) => (
            <div key={deg} className="absolute left-1/2 top-1/2" style={{ transform: `rotate(${deg}deg) translateY(-68px)` }}>
              <div
                className="-translate-x-1/2 -translate-y-1/2 animate-[bob_1.4s_ease-in-out_infinite] motion-reduce:animate-none"
                style={{ animationDelay: `${i * 0.45}s` }}
              >
                <Fin className="h-9 w-9 text-ink -scale-x-100" />
              </div>
            </div>
          ))}
        </div>
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl">🐟</span>
      </div>
      <p className="heading text-[28px]">The sharks are swirling…</p>
      <p className="text-[15px] text-slate max-w-md">{text}</p>
    </div>
  );
}
