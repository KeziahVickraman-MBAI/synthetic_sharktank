"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SHARKS } from "../../config/sharks";
import { SharkAvatar } from "./SharkAvatar";
import { StartButton } from "./StartSession";

const STAGES = [
  { name: "Discover", direction: "Explore the problem", text: "Understand your customers, their frustrations and your store’s constraints." },
  { name: "Define", direction: "Focus the brief", text: "Choose the customer need worth solving and confirm your brief." },
  { name: "Develop", direction: "Explore possibilities", text: "Explore three pitches. Edit, replace and select your contenders." },
  { name: "Deliver", direction: "Choose what to test", text: "Hear the Sharks, choose a product and decide what to test next." },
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
    <div className={section === "journey" ? "space-y-4" : "space-y-7"}>
      <section className={section === "journey" ? "py-1" : "grid gap-8 py-2 lg:grid-cols-[1.2fr_1fr] lg:items-center"}>
        <div className={section === "journey" ? "flex flex-wrap items-center justify-between gap-4" : "space-y-5"}>
          {section !== "journey" && <p className="label">THE PITCH ROOM / FOR E-COMMERCE SELLERS</p>}
          <h1 className={section === "journey" ? "heading text-2xl" : "heading max-w-[16ch] text-4xl sm:text-5xl"}>{section === "journey" ? "Your journey through the tank" : <>Your next product.<br />Put it to the Sharks.</>}</h1>
          {section !== "journey" && <p className="max-w-lg text-lg text-slate">Explore three product ideas. Hear the Sharks’ verdicts. Leave with one product to test and a clear brief.</p>}
          <StartButton />
          {section !== "journey" && <p className="text-sm text-slate">You set the brief. You make the final call.</p>}
        </div>
        {section !== "journey" && <aside className="pitch-frame rounded-xl px-5 py-6 sm:px-7" aria-labelledby="panel-intro-title">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#b8c9d1]">Your pitch. Their toughest questions.</p>
          <h2 id="panel-intro-title" className="mt-2 text-2xl font-semibold tracking-tight">Small fins. Big opinions.</h2>
          <ul className="mt-4 divide-y divide-white/15">
            {([
              { id: "opsfin", name: "Bucks", role: "Finance", question: "Will the numbers add up?", color: "text-[#f3cf85]" },
              { id: "ecommerce", name: "Parks", role: "Marketplace", question: "Why yours over the next listing?", color: "text-[#9ed5ee]" },
              { id: "market", name: "Sparks", role: "Customer", question: "Will customers come back for more?", color: "text-[#dfc4ef]" },
            ] as const).map(shark => <li key={shark.id} className="flex items-center gap-3 py-3">
              <SharkAvatar id={shark.id} />
              <div className="min-w-0">
                <p className="flex flex-wrap items-baseline gap-x-2"><span className="text-lg font-semibold">{shark.name}</span><span className={`text-xs font-medium ${shark.color}`}>{shark.role}</span></p>
                <p className="mt-0.5 text-sm leading-snug text-white/85">{shark.question}</p>
              </div>
            </li>)}
          </ul>
          <p className="border-t border-white/15 pt-3 text-xs text-[#b8c9d1]">Three AI perspectives. The final call is yours.</p>
        </aside>}

      </section>
      <section className="border-t border-rule pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label="Explore the platform">
            <button className={`btn ${section === "sharks" ? "btn-selected" : ""}`} aria-pressed={section === "sharks"} onClick={() => setSection(section === "sharks" ? null : "sharks")}>Meet the Sharks</button>
            <button className={`btn ${section === "journey" ? "btn-selected" : ""}`} aria-pressed={section === "journey"} onClick={() => setSection(section === "journey" ? null : "journey")}>How it works</button>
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
        ) : section === "journey" ? (
          <div className="mt-4 rounded-lg border border-rule bg-sheet p-5">
            <h2 className="font-semibold">The Double Diamond: explore, then focus</h2>
            <div className="my-4 grid gap-3 sm:grid-cols-2 sm:gap-0">
              {["Find the right problem", "Explore the solution"].map((label, diamond) => (
                <figure key={label}>
                  <figcaption className="mb-2 text-center text-sm font-medium text-slate">{label}</figcaption>
                  <svg viewBox="0 0 480 210" className="mx-auto w-full max-w-[480px]" role="img" aria-label={`${label}: ${STAGES[diamond * 2].name} expands possibilities; ${STAGES[diamond * 2 + 1].name} narrows them into a decision.`}>
                    <path d="M8 105 L240 12 L240 198 Z" fill={diamond ? "#e8f2ef" : "#eff5fb"} stroke={diamond ? "#176c68" : "#285d8a"} strokeWidth="2" />
                    <path d="M240 12 L472 105 L240 198 Z" fill={diamond ? "#176c68" : "#152c40"} />
                    <path d="M8 105 H472" stroke={diamond ? "#176c68" : "#285d8a"} strokeOpacity="0.2" strokeDasharray="4 5" />
                    <text x="155" y="95" textAnchor="middle" fill="#152c40" fontSize="21" fontWeight="600">{STAGES[diamond * 2].name}</text>
                    <text x="155" y="122" textAnchor="middle" fill="#596771" fontSize="14">Explore widely</text>
                    <text x="318" y="95" textAnchor="middle" fill="white" fontSize="21" fontWeight="600">{STAGES[diamond * 2 + 1].name}</text>
                    <text x="318" y="122" textAnchor="middle" fill="white" fontSize="14">Choose deliberately</text>
                  </svg>
                </figure>
              ))}
            </div>
            <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{STAGES.map((stage, i) => <li key={stage.name}><p className="text-xs font-medium text-action">0{i + 1} · {stage.name}</p><h3 className="mt-1 text-sm font-semibold">{stage.direction}</h3><p className="mt-2 text-sm text-slate">{stage.text}</p></li>)}</ol>
            <p className="mt-4 text-xs text-slate">Adapted from the <a href="https://www.designcouncil.org.uk/resources/the-double-diamond/" className="underline">Design Council’s Double Diamond</a> (CC BY 4.0). A recommendation is a starting point for customer testing.</p>
            {score && <p className="mt-2 text-sm text-slate">With your own ideas, you’ll go from store context to your pitches and the panel.</p>}
          </div>
        ) : null}
      </section>
    </div>
  );
}
