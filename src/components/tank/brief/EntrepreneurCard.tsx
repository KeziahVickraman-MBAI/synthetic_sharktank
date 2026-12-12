// The example run's seller, as on slide 2 of the group's deck: who she is, what she would use the
// platform for. Shown on the Brief screen of the example run only, in the
// deck's look (cream and pastel stickers, Fraunces and Caveat). The illustration is cut from the deck.
import Image from "next/image";
import { Check } from "lucide-react";

const USES = [
  ["A ", "new product", " that fits her store"],
  ["Ideas ", "beyond the usual AI answer", ""],
  ["A ", "prototype", " and Shark feedback first"],
  ["A ", "launch plan and BMC", " to act on"],
] as const;


export default function EntrepreneurCard() {
  return (
    <section aria-label="Our in-house entrepreneur" className="deck-sticker grid items-center gap-5 rounded-2xl bg-[#fff1dc] p-5 text-deck-ink sm:p-6 md:grid-cols-[auto_1fr] lg:grid-cols-[auto_1.2fr_1fr] lg:gap-8">
      <Image src="/entrepreneur.png" alt="Illustration of the seller: a young woman with a hair bun holding a tablet with a tick, next to stacked parcels and AI gadgets" width={150} height={154} className="mx-auto shrink-0 md:row-span-2 lg:row-span-1" />
      <div className="space-y-2">
        <p className="text-xs font-bold tracking-wider text-deck-ink/70 uppercase">Who it is for · our in-house entrepreneur</p>
        <h2 className="font-deck! text-2xl leading-tight font-semibold sm:text-[28px]">A small e-commerce owner of AI gadgets</h2>
        <p className="text-[15px]">
          Sells AI transcribers, VR headsets and smart glasses with little stock, and wants a <strong>new product line</strong>.
        </p>
        <p className="text-sm text-deck-ink/80">The example brief below is written for her store&apos;s customers.</p>
      </div>
      <div className="space-y-2 lg:border-l-2 lg:border-dashed lg:border-deck-ink/25 lg:pl-8">
        <p className="text-xs font-bold tracking-wider text-deck-ink/70 uppercase">What she would use it for</p>
        <ul className="space-y-1 text-[15px]">
          {USES.map(([a, b, c]) => (
            <li key={b} className="flex items-start gap-1.5">
              <Check className="mt-1 size-4 shrink-0" aria-hidden />
              <span>
                {a}
                <strong>{b}</strong>
                {c}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
