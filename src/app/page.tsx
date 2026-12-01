import StartSession from "@/components/StartSession";
import { FLOW_STEPS } from "@/lib/flow";

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="text-center space-y-6 pt-8">
        <div className="kicker">For e-commerce sellers</div>
        <h1 className="display text-6xl sm:text-8xl">
          Step into <span className="text-gold">the Tank</span>
        </h1>
        <p className="text-xl text-ink/90 max-w-2xl mx-auto">
          Invent a new physical product for your store, then pitch it to a panel of three Sharks.
        </p>
        <div className="max-w-md mx-auto">
          <StartSession initial="our_tool" />
        </div>
      </section>

      <section className="space-y-4">
        <div className="text-center">
          <div className="kicker">How it works</div>
          <h2 className="display text-4xl mt-2">Two phases. Three gates. You decide at every gate.</h2>
        </div>
        <ol className="flex flex-wrap justify-center gap-2 text-sm">
          {FLOW_STEPS.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2">
              {i > 0 && <span className="text-muted">→</span>}
              <span className={s.gate ? "chip border-gold/50! text-gold-soft! italic" : "chip text-ink!"}>{s.label}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
