import { SHARKS } from "../../config/sharks";
import { SharkBadge } from "./SharkAvatar";

export default function SharksSwirling({ text }: { text: string }) {
  return (
    <section className="rounded-lg border border-rule bg-sheet p-6 sm:p-9" role="status" aria-live="polite">
      <p className="label">AT THE JUDGES’ TABLE</p>
      <h3 className="heading mt-3 text-3xl">The panel is considering your pitches.</h3>
      <p className="mt-3 max-w-xl text-slate">{text}</p>
      <div className="mt-8 grid gap-6 border-t border-rule pt-6 md:grid-cols-3">{SHARKS.map(s => <SharkBadge key={s.id} id={s.id} compact />)}</div>
      <p className="mt-6 text-sm text-slate">Your feedback will appear here when the review is ready.</p>
    </section>
  );
}
