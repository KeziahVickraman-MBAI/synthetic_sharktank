"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SHARKS } from "../../config/sharks";
import { SharkAvatar } from "./SharkAvatar";
import { StartButton } from "./StartSession";
import Fin from "./Fin";

const STAGES = [
  { name: "Discover", direction: "Explore the problem", text: "Bring what you know about your customers, their frustrations and your store’s constraints." },
  { name: "Define", direction: "Focus the brief", text: "Choose the customer need worth solving. Review and confirm the brief before generating ideas." },
  { name: "Develop", direction: "Explore possibilities", text: "Review three product pitches. Edit or replace them, then select the contenders for the panel." },
  { name: "Deliver", direction: "Choose what to test", text: "Compare the Sharks’ critiques and choose a product to validate. Real customer testing comes next." },
];
const VOICES = {
  ecommerce: { title: "The marketplace strategist", mentor: "Why would a shopper choose this over the next listing?", tv: "You’ve got one scroll to win them. Why your product?", bio: "Mei Lin examines marketplace fit, competing listings and whether the product gives buyers a clear reason to choose your store." },
  opsfin: { title: "The numbers challenger", mentor: "Can you source and deliver this at a sustainable margin?", tv: "Show me the margin. A great pitch still has to pay its way.", bio: "Arjun challenges unit costs, sourcing assumptions, shipping and returns. He looks for a practical route from proposal to delivery." },
  market: { title: "The customer advocate", mentor: "What would convince customers to try it and keep using it?", tv: "Novelty gets attention. What makes customers come back?", bio: "Sofia focuses on demand, customer sentiment and how you would reach your first buyers. She challenges assumptions about lasting value." },
};

export default function TankIntroduction() {
  const [section, setSection] = useState<"sharks" | "journey">("sharks");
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
      <section className="grid gap-8 py-2 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="space-y-5">
          <p className="label">THE PITCH ROOM / FOR E-COMMERCE SELLERS</p>
          <h1 className="heading max-w-[16ch] text-4xl sm:text-5xl">Your next product.<br />Put it to the Sharks.</h1>
          <p className="max-w-lg text-lg text-slate">Explore three product ideas. Hear the Sharks’ verdicts. Leave with one product to test and a clear brief.</p>
          <StartButton />
          <p className="text-sm text-slate">You set the brief. You make the final call.</p>
        </div>
        <aside className="pitch-frame rounded-lg p-6 sm:p-8">
          <div className="flex items-center justify-between"><p className="label">AT THE TABLE</p><Fin className="h-7 w-7" /></div>
          <h2 className="heading mt-4 text-2xl">Three perspectives.<br />A stronger pitch.</h2>
          <ul className="mt-5 space-y-3 text-sm text-white/80">
            <li>Will customers want it?</li><li>Can the business work?</li><li>Can you deliver it?</li>
          </ul>
        </aside>
      </section>
      <section className="border-t border-rule pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label="Explore the platform">
            <button className={`btn ${section === "sharks" ? "btn-selected" : ""}`} aria-pressed={section === "sharks"} onClick={() => setSection("sharks")}>Meet the Sharks</button>
            <button className={`btn ${section === "journey" ? "btn-selected" : ""}`} aria-pressed={section === "journey"} onClick={() => setSection("journey")}>How it works</button>
          </div>
          <details className="text-sm">
            <summary className="min-h-11 py-2 text-slate">Team preview</summary>
            <div className="flex gap-2 py-2">
              <button className={`btn ${!theatrical ? "btn-selected" : ""}`} aria-pressed={!theatrical} onClick={() => chooseStyle("mentor")}>Mentors</button>
              <button className={`btn ${theatrical ? "btn-selected" : ""}`} aria-pressed={theatrical} onClick={() => chooseStyle("tv")}>TV-style</button>
            </div>
          </details>
        </div>
        {section === "sharks" ? (
          <div className={`mt-4 rounded-lg p-5 ${theatrical ? "pitch-frame" : "bg-sheet border border-rule"}`}>
            <div className="grid gap-6 md:grid-cols-3">
              {SHARKS.map(shark => <article key={shark.id}>
                <div className="flex items-center gap-3"><SharkAvatar id={shark.id} /><div><h3 className="font-semibold">{shark.name}</h3><p className={`text-xs ${theatrical ? "text-white/70" : "text-slate"}`}>{shark.role}</p></div></div>
                <p className="mt-3 text-sm">“{theatrical ? VOICES[shark.id].tv : VOICES[shark.id].mentor}”</p>
              </article>)}
            </div>
            <p className={`mt-4 text-xs ${theatrical ? "text-white/65" : "text-slate"}`}>Simulated judges, not real investors. Both presentation styles use the same evaluation criteria.</p>
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-rule bg-sheet p-5">
            <h2 className="font-semibold">The Double Diamond: explore, then focus</h2>
            <div className="my-3 grid grid-cols-2 gap-3 text-center text-xs text-slate"><span>◇ Find the right problem</span><span>◇ Explore the solution</span></div>
            <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{STAGES.map((stage, i) => <li key={stage.name}><p className="text-xs font-medium text-action">0{i + 1} · {stage.name}</p><h3 className="mt-1 text-sm font-semibold">{stage.direction}</h3><p className="mt-2 text-sm text-slate">{stage.text}</p></li>)}</ol>
            <p className="mt-4 text-xs text-slate">Adapted from the <a href="https://www.designcouncil.org.uk/resources/the-double-diamond/" className="underline">Design Council’s Double Diamond</a> (CC BY 4.0). A recommendation is a starting point for customer testing.</p>
            {score && <p className="mt-2 text-sm text-slate">With your own ideas, you’ll go from store context to your pitches and the panel.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
