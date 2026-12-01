import { SHARKS } from "../../config/sharks";
import Fin from "./Fin";
import { SharkAvatar } from "./SharkAvatar";

export default function SharksSwirling({ text, ready = false, onSkip }: { text: string; ready?: boolean; onSkip?: () => void }) {
  return (
    <section className="shark-theatre rounded-xl px-5 py-8 text-center sm:p-10">
      <p className="text-xs font-semibold tracking-[0.2em] text-white/70">INSIDE THE TANK</p>
      <div className="shark-pool mx-auto my-6" aria-hidden="true">
        <div className="shark-ripple" /><div className="shark-ripple shark-ripple-delayed" />
        {[0, 1, 2].map(i => (
          <div key={i} className={`shark-orbit shark-orbit-${i}`}>
            <Fin className="shark-fin h-12 w-12 sm:h-16 sm:w-16" />
          </div>
        ))}
        <span className="shark-pool-center">THE PITCH</span>
      </div>
      <h3 className="text-3xl font-semibold tracking-tight sm:text-4xl">The Sharks are swirling…</h3>
      <p className="mx-auto mt-3 max-w-lg text-base text-white/75">{text}</p>
      <div className="mx-auto mt-7 grid max-w-2xl gap-4 border-t border-white/20 pt-5 sm:grid-cols-3">
        {SHARKS.map(s => <div key={s.id}><div className="mb-2 flex justify-center"><SharkAvatar id={s.id} /></div><p className="font-semibold">{s.name}</p><p className="mt-1 text-xs text-white/65">{s.role}</p></div>)}
      </div>
      <p role="status" aria-live="polite" className="mt-6 text-sm text-white/80">{ready ? "The verdicts are in. Get ready for the reveal." : "The panel is reviewing your pitches. Verdicts will appear when ready."}</p>
      {onSkip && <button className="mt-3 min-h-11 rounded px-4 text-sm text-white underline underline-offset-4 hover:bg-white/10 focus-visible:outline-white" onClick={onSkip}>{ready ? "Reveal the verdicts now" : "Skip the intro"}</button>}
    </section>
  );
}
