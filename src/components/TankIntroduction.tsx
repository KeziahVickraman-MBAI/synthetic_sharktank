"use client";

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
  const params = useSearchParams();
  const router = useRouter();
  const theatrical = params.get("style") === "tv";
  const score = ["human", "chatgpt"].includes(params.get("condition") ?? "");
  function chooseStyle(style: string) {
    const next = new URLSearchParams(params.toString());
    next.set("style", style);
    router.replace(`/welcome?${next.toString()}`, { scroll: false });
  }

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Meet the Sharks · compare presentation styles</legend>
          <div className="flex gap-2">
            <button className={`btn ${!theatrical ? "btn-selected" : ""}`} aria-pressed={!theatrical} onClick={() => chooseStyle("mentor")}>Business mentors</button>
            <button className={`btn ${theatrical ? "btn-selected" : ""}`} aria-pressed={theatrical} onClick={() => chooseStyle("tv")}>TV-style Sharks</button>
          </div>
        </fieldset>
        <a href="#enter-tank" className="link text-sm">Skip to the start</a>
      </div>

      <header className={theatrical ? "pitch-frame rounded-xl p-7 sm:p-12" : "border-b border-rule pb-8"}>
        <div className="flex items-center gap-3"><Fin className="h-7 w-7" /><p className="text-sm font-medium tracking-widest">BEFORE YOU ENTER THE TANK</p></div>
        <h1 className="heading mt-5 max-w-3xl text-4xl sm:text-5xl">{theatrical ? "Three Sharks. Tough questions. Your final call." : "A clearer problem. A stronger pitch. An informed choice."}</h1>
        <p className={`mt-5 max-w-2xl text-lg ${theatrical ? "text-white/75" : "text-slate"}`}>Explore widely. Choose deliberately. First find the right problem, then explore products that could solve it.</p>
      </header>

      <section aria-labelledby="journey-title">
        <p className="label">THE DOUBLE DIAMOND</p>
        <h2 id="journey-title" className="heading mt-2 text-3xl">How your pitch takes shape</h2>
        <p className="mt-3 max-w-2xl text-slate">Each diamond opens up possibilities, then narrows them into a decision. This platform adapts that approach to product ideation.</p>
        <div className="my-7 grid gap-5 sm:grid-cols-2">
          {["Find the right problem", "Find a promising solution"].map((label, i) => (
            <figure key={label} className="text-center">
              <figcaption className="mb-3 font-semibold">{label}</figcaption>
              <svg viewBox="0 0 440 190" className="mx-auto w-full max-w-md" role="img" aria-label={`${STAGES[i * 2].name}: explore. ${STAGES[i * 2 + 1].name}: focus.`}>
                <path d="M12 95 L220 10 L220 180 Z" fill={i ? "#e8f2ef" : "#eff5fb"} stroke={i ? "#176c68" : "#285d8a"} strokeWidth="2" />
                <path d="M220 10 L428 95 L220 180 Z" fill={i ? "#176c68" : "#152c40"} />
                <text x="143" y="92" textAnchor="middle" fill="#152c40" fontSize="18" fontWeight="600">{STAGES[i * 2].name}</text>
                <text x="143" y="116" textAnchor="middle" fill="#596771" fontSize="12">Explore</text>
                <text x="287" y="92" textAnchor="middle" fill="white" fontSize="18" fontWeight="600">{STAGES[i * 2 + 1].name}</text>
                <text x="287" y="116" textAnchor="middle" fill="white" fontSize="12">Focus</text>
              </svg>
            </figure>
          ))}
        </div>
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map((stage, i) => <li key={stage.name} className="border-t-2 border-rule pt-4"><p className="label">0{i + 1} / {stage.name}</p><h3 className="mt-2 font-semibold">{stage.direction}</h3><p className="mt-2 text-sm text-slate">{stage.text}</p></li>)}
        </ol>
        <p className="mt-6 text-sm text-slate">The journey can repeat as you learn. A panel recommendation is a starting point for testing, not evidence of market success.</p>
        {score && <p className="mt-3 rounded-md bg-action-soft p-4 text-sm">You’re bringing your own ideas: we’ll capture your seller context, then take your pitches to the panel. The full ideation journey above is available from the main product flow.</p>}
        <p className="mt-4 text-xs text-slate">Adapted from the <a className="underline underline-offset-4" href="https://www.designcouncil.org.uk/resources/the-double-diamond/" target="_blank" rel="noreferrer">Design Council’s Double Diamond</a> (<a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>). Diagram and platform mapping adapted for this project.</p>
      </section>

      <section aria-labelledby="sharks-title" className={theatrical ? "pitch-frame rounded-xl p-6 sm:p-9" : "border-t border-rule pt-8"}>
        <p className={theatrical ? "text-sm text-white/65" : "label"}>{theatrical ? "TAKE YOUR PLACE AT THE TABLE" : "THREE COMPLEMENTARY PERSPECTIVES"}</p>
        <h2 id="sharks-title" className="heading mt-2 text-3xl">Meet the Sharks</h2>
        <p className={`mt-3 max-w-2xl ${theatrical ? "text-white/75" : "text-slate"}`}>A simulated panel, not real investors. Each Shark challenges a different part of your pitch.</p>
        <div className="mt-7 grid gap-6 lg:grid-cols-3">
          {SHARKS.map((shark, i) => {
            const voice = VOICES[shark.id];
            return <article key={shark.id} className={theatrical ? "border-t border-white/25 pt-5" : "border-t border-rule pt-5"}>
              <div className="flex items-center gap-3">{theatrical ? <span className="grid h-12 w-12 place-items-center rounded-full border border-white/40 text-lg font-semibold">{shark.name.split(" ").map(n => n[0]).join("")}</span> : <SharkAvatar id={shark.id} />}<div><p className={theatrical ? "text-xs text-white/60" : "label"}>SHARK 0{i + 1}</p><h3 className="text-lg font-semibold">{shark.name}</h3></div></div>
              <p className={`mt-4 text-sm font-medium ${theatrical ? "text-white/70" : "text-action"}`}>{theatrical ? voice.title : shark.role}</p>
              <blockquote className="mt-3 text-xl leading-snug">“{theatrical ? voice.tv : voice.mentor}”</blockquote>
              <details className="mt-4"><summary className={`min-h-11 py-2 text-sm ${theatrical ? "text-white/75" : "text-slate"}`}>What {shark.name.split(" ")[0]} looks for</summary><p className={`mt-2 text-sm ${theatrical ? "text-white/75" : "text-slate"}`}>{voice.bio}</p></details>
            </article>;
          })}
        </div>
        <p className={`mt-6 border-t pt-4 text-sm ${theatrical ? "border-white/20 text-white/65" : "border-rule text-slate"}`}>Both styles use the same judges and scoring criteria. This toggle changes their introduction, not their evaluations. Share this page’s URL to show your team the selected style.</p>
      </section>

      <section id="enter-tank" className="scroll-mt-6 border-t border-rule py-8">
        <h2 className="heading text-3xl">You have the final say.</h2>
        <p className="mb-6 mt-3 max-w-2xl text-slate">Confirm the brief, choose the pitches, and accept or challenge the panel’s recommendation. The Sharks advise. You decide.</p>
        <StartButton enterDirectly />
      </section>
    </div>
  );
}
