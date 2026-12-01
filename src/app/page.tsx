import Link from "next/link";
import { Suspense } from "react";
import { StartButton } from "@/components/StartSession";
import { SharkBadge } from "@/components/SharkAvatar";
import { SHARKS } from "../../config/sharks";
import Fin from "@/components/Fin";

export default function Home() {
  return (
    <div className="space-y-14 sm:space-y-20">
      <section className="grid gap-10 py-4 lg:grid-cols-[1.3fr_1fr] lg:items-center">
        <div className="space-y-6">
          <p className="label">THE PITCH ROOM / FOR E-COMMERCE SELLERS</p>
          <h1 className="heading max-w-[15ch] text-4xl sm:text-6xl">Your next product.<br />Put it to the Sharks.</h1>
          <p className="max-w-lg text-lg text-slate">Turn what you know about your customers into three product ideas. Let the panel challenge them. Choose the one worth pursuing.</p>
          <Suspense fallback={<div className="min-h-11" />}><StartButton /></Suspense>
          <p className="text-sm text-slate">You set the brief. You make the final call.</p>
        </div>
        <aside className="pitch-frame rounded-lg p-7 sm:p-9">
          <div className="flex items-center justify-between border-b border-white/20 pb-5">
            <p className="label">AT THE TABLE</p><Fin className="h-8 w-8" />
          </div>
          <h2 className="heading mt-6 text-3xl">Three perspectives.<br />A stronger pitch.</h2>
          <dl className="mt-7 space-y-5">
            {[["01", "Will customers want it?", "Customer demand and a reason to choose you."], ["02", "Can the business work?", "Pricing, margins and room to grow."], ["03", "Can you deliver it?", "Sourcing, practical constraints and risk."]].map(([n, title, text]) => (
              <div key={n} className="flex gap-4"><span className="text-sm text-white/50 pt-1">{n}</span><div><dt className="font-semibold">{title}</dt><dd className="mt-1 text-sm text-white/70">{text}</dd></div></div>
            ))}
          </dl>
        </aside>
      </section>
      <section className="border-t border-rule pt-8">
        <h2 className="heading text-2xl">The Double Diamond: from a brief to a decision</h2>
        <ol className="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {[["Discover", "Explore your store, customers and constraints."], ["Define", "Confirm the customer problem worth solving."], ["Develop", "Explore product ideas and choose your contenders."], ["Deliver", "Hear the panel and choose what to test next."]].map(([title, text], i) => (
            <li key={title} className="border-t border-rule pt-4"><span className="label">0{i + 1}</span><h3 className="mt-2 font-semibold text-lg">{title}</h3><p className="mt-2 text-slate">{text}</p></li>
          ))}
        </ol>
      </section>
      <section className="border-t border-rule pt-8 pb-6">
        <div className="mb-6"><h2 className="heading text-2xl">Meet your Sharks</h2><p className="mt-2 text-sm text-slate">A simulated panel with three different business perspectives.</p></div>
        <div className="grid gap-6 md:grid-cols-3">{SHARKS.map(s => <SharkBadge key={s.id} id={s.id} />)}</div>
        <Link href="/welcome" className="link mt-5">Meet the panel & explore how it works</Link>
      </section>
    </div>
  );
}
