"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SHARKS } from "../../config/sharks";
import { SharkAvatar } from "./SharkAvatar";
import { StartButton } from "./StartSession";
import DoubleDiamond from "./DoubleDiamond";

const JOURNEY = [
  { fn: "Ideate", steps: ["Your brief", "Three ideas"] },
  { fn: "Evaluate", steps: ["Shark review", "Refine & test"] },
];

const VOICES = {
  ecommerce: { title: "The marketplace strategist", mentor: "Why would a shopper choose this over the next listing?", tv: "You’ve got one scroll to win them. Why your product?", bio: "Parks examines marketplace fit, competing listings and whether the product gives buyers a clear reason to choose your store." },
  opsfin: { title: "The numbers challenger", mentor: "Can you source and deliver this at a sustainable margin?", tv: "Show me the margin. A great pitch still has to pay its way.", bio: "Bucks challenges unit costs, sourcing assumptions, shipping and returns. He looks for a practical route from proposal to delivery." },
  market: { title: "The customer advocate", mentor: "What would convince customers to try it and keep using it?", tv: "Novelty gets attention. What makes customers come back?", bio: "Sparks focuses on demand, customer sentiment and how you would reach your first buyers. She challenges assumptions about lasting value." },
};

export default function TankIntroduction() {
  const [section, setSection] = useState<"sharks" | "journey" | null>(null);
  const params = useSearchParams();
  const router = useRouter();
  const theatrical = params.get("style") === "tv";
  const score = ["human", "chatgpt"].includes(params.get("condition") ?? "");
  function chooseStyle(style: string) {
    const next = new URLSearchParams(params.toString());
    next.set("style", style);
    router.replace(`/?${next.toString()}`, { scroll: false });
  }

  return (
    <div className="space-y-7">
      <section className="grid gap-8 py-4 sm:py-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="space-y-5">
          <p className="label">For e-commerce sellers, current and aspiring</p>
          <h1 className="display-heading max-w-[16ch] text-[40px] sm:text-[56px]">Find a product idea worth pursuing.</h1>
          <p className="max-w-lg text-lg text-slate">
            Turn your business context into three product ideas. Let the Sharks challenge them, then refine the strongest direction.
          </p>
          <StartButton />
        </div>
        <aside aria-label="Your Shark panel" className="py-4">
          <div className="shark-lineup grid grid-cols-3 items-start gap-2">
            {([
              { id: "opsfin", name: "Bucks", role: "Finance", color: "text-[#866020]" },
              { id: "ecommerce", name: "Parks", role: "Marketplace", color: "text-[#285d8a]" },
              { id: "market", name: "Sparks", role: "Customer", color: "text-[#704399]" },
            ] as const).map((shark) => (
              <figure key={shark.id} className="text-center">
                <div className="flex justify-center">
                  <SharkAvatar id={shark.id} size="lg" />
                </div>
                <figcaption className="mt-3">
                  <span className="block text-lg font-semibold">{shark.name}</span>
                  <span className={`text-xs font-medium ${shark.color}`}>{shark.role}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-7 text-center text-xs text-slate">Three AI perspectives. The final call is yours.</p>
        </aside>
      </section>

      <ol aria-label="Your journey" className="grid gap-4 border-y border-rule py-5 sm:grid-cols-2">
        {JOURNEY.map((group, g) => (
          <li key={group.fn} className="space-y-2">
            <p className="label">{group.fn}</p>
            <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {group.steps.map((label, i) => (
                <li key={label} className="flex items-center gap-3">
                  <span className="text-xs tabular-nums text-action">0{g * 2 + i + 1}</span>
                  <span className="font-medium">{label}</span>
                  {i < group.steps.length - 1 && <span aria-hidden className="text-slate">→</span>}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              className={`btn ${section === "sharks" ? "btn-selected" : ""}`}
              aria-expanded={section === "sharks"}
              aria-controls="home-sharks"
              onClick={() => setSection(section === "sharks" ? null : "sharks")}
            >
              Meet the Sharks
            </button>
            <button
              className={`btn ${section === "journey" ? "btn-selected" : ""}`}
              aria-expanded={section === "journey"}
              aria-controls="home-journey"
              onClick={() => setSection(section === "journey" ? null : "journey")}
            >
              How it works
            </button>
          </div>
          <details className="text-sm">
            <summary className="min-h-11 py-2 text-slate">Team preview</summary>
            <div className="flex gap-2 py-2">
              <button className={`btn ${!theatrical ? "btn-selected" : ""}`} aria-pressed={!theatrical} onClick={() => chooseStyle("mentor")}>
                Mentors
              </button>
              <button className={`btn ${theatrical ? "btn-selected" : ""}`} aria-pressed={theatrical} onClick={() => chooseStyle("tv")}>
                TV-style
              </button>
            </div>
          </details>
        </div>
        {section === "sharks" && (
          <div id="home-sharks" className={`rounded-lg p-5 ${theatrical ? "pitch-frame" : "border border-rule bg-sheet"}`}>
            <div className="grid gap-6 md:grid-cols-3">
              {SHARKS.map((shark) => (
                <article key={shark.id}>
                  <div className="flex items-center gap-3">
                    <SharkAvatar id={shark.id} />
                    <div>
                      <h3 className="font-semibold">{shark.name}</h3>
                      <p className={`text-xs ${theatrical ? "text-white/70" : "text-slate"}`}>{shark.role}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm">“{theatrical ? VOICES[shark.id].tv : VOICES[shark.id].mentor}”</p>
                </article>
              ))}
            </div>
            <p className={`mt-4 text-xs ${theatrical ? "text-white/65" : "text-slate"}`}>
              Simulated judges, not real investors. Both presentation styles use the same evaluation criteria.
            </p>
          </div>
        )}
        {section === "journey" && (
          <div id="home-journey" className="rounded-lg border border-rule bg-sheet p-5">
            <h2 className="mb-4 font-semibold">Two steps: ideate, then evaluate</h2>
            <DoubleDiamond />
            <p className="mt-4 text-xs text-slate">
              Adapted from the{" "}
              <a href="https://www.designcouncil.org.uk/resources/the-double-diamond/" className="underline">
                Design Council’s Double Diamond
              </a>{" "}
              (CC BY 4.0).
            </p>
            {score && <p className="mt-2 text-sm text-slate">With your own ideas, you’ll go from your context straight to the Shark review.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
