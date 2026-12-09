// The landing page. The visual standard every other screen matches (DESIGN.md section 12).
import Image from "next/image";
import Link from "next/link";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { STAGES } from "@/lib/tank/flow";
import { FinMark } from "@/components/tank/Fin";
import { SharkPortrait } from "@/components/tank/SharkPortrait";
import AverageFigure from "@/components/tank/landing/AverageFigure";
import EnterButtons from "@/components/tank/landing/EnterButtons";
import ModelLanes from "@/components/tank/landing/ModelLanes";

const TAKEAWAYS = [
  {
    title: "A winning concept",
    text: "Scored by four Sharks on desirability, feasibility, viability, market need and novelty, with their reasons and where they disagree.",
  },
  {
    title: "Proof of distance",
    text: "A novelty number for every idea: how far it sits from the average answer, measured against what any AI suggests.",
  },
  {
    title: "A matched pair to print",
    text: "Two STL files: the best plain-prompt design and the best design from the process, ready to print side by side.",
  },
  {
    title: "A skill to repeat it",
    text: "The procedure, prompts and frameworks as one markdown file, so another agent can run the same process.",
  },
];

const WRAP = "mx-auto w-full max-w-[1120px] px-6 lg:px-8";
const H2 = "max-w-[620px] text-3xl sm:text-4xl";

export default function Landing() {
  const pictured = TANK_SHARKS.filter((s) => s.image);
  return (
    <>
      <header className={`${WRAP} flex items-center justify-between py-4`}>
        <Link href="/" className="flex min-h-11 items-center gap-2 text-foam">
          <FinMark className="size-6" />
          <span className="text-[17px] font-semibold tracking-tight">Synthetic Shark Tank</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm text-mist">
          <a href="#how" className="hidden min-h-11 items-center transition-colors hover:text-foam sm:flex">
            How it works
          </a>
          <a href="#sharks" className="hidden min-h-11 items-center transition-colors hover:text-foam sm:flex">
            The Sharks
          </a>
          <a href="#models" className="flex min-h-11 items-center transition-colors hover:text-foam">
            Models
          </a>
        </nav>
      </header>

      <main id="main-content">
        {/* ---------- Hero ---------- */}
        <section className={`${WRAP} grid items-center gap-12 pt-12 pb-20 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:pt-24 lg:pb-28`}>
          <div>
            <p className="dt-label">For business owners: AI-enabled hardware products</p>
            <h1 className="mt-4 text-[2.5rem] leading-[1.05] sm:text-6xl">Get past the obvious idea.</h1>
            <p className="mt-6 max-w-[34rem] text-lg text-mist-hi">
              Ask any AI for a AI-enabled hardware product idea and you get the average of everything it has read. Synthetic Shark Tank pushes your ideas away from that average, then measures how far they got.
              </p>
            <div className="mt-9">
              <EnterButtons />
            </div>
          </div>
          <div className="flex items-end justify-center gap-2 sm:gap-4" aria-label="The Sharks who judge your ideas">
            {pictured.map((sh, i) => (
              <figure key={sh.id} className={`flex min-w-0 flex-1 flex-col items-center ${i === 1 ? "pb-8" : ""}`}>
                <Image src={sh.image!} alt={sh.alt} width={336} height={336} sizes="(min-width: 640px) 176px, 30vw" priority className="h-auto w-full max-w-[176px]" />
                <figcaption className="mt-2 text-center">
                  <span className="block font-semibold text-foam">{sh.name}</span>
                  <span className="block text-sm text-mist">{sh.role}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* ---------- The problem ---------- */}
        <section className="border-y border-line bg-navy">
          <div className={`${WRAP} grid items-center gap-12 py-20 lg:grid-cols-2`}>
            <div>
              <p className="dt-label">The problem</p>
              <h2 className={`mt-3 ${H2}`}>Every model gives the same answer.</h2>
              <p className="mt-5 text-lg text-mist-hi">
                A language model answers with what is most likely. Ask three different models for an AI device that remembers what the family said and you get three voice recorders. A better prompt
                does not fix this. What does is a process that makes the model, and you, explore a playful what-if on purpose, and then checks whether it worked.
              </p>
            </div>
            <AverageFigure />
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how" className={`${WRAP} scroll-mt-8 py-20 lg:py-24`}>
          <p className="dt-label">How it works</p>
          <h2 className={`mt-3 ${H2}`}>Six stages, each built on one idea about creativity.</h2>
          <ol className="mt-12 grid gap-x-12 sm:grid-cols-2">
            {STAGES.map((st) => (
              <li key={st.id} className="flex gap-5 border-t border-line py-6">
                <span className="dt-num w-7 shrink-0 pt-0.5 text-sm text-mist">{st.n}</span>
                <span>
                  <span className="block text-lg font-semibold text-foam">{st.title}</span>
                  <span className="mt-0.5 block text-[15px] text-mist-hi">{st.verb}</span>
                  <span className="mt-2 block text-[15px] text-mist">{st.principle}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- The panel ---------- */}
        <section id="sharks" className="scroll-mt-8 border-y border-line bg-navy">
          <div className={`${WRAP} py-20 lg:py-24`}>
            <p className="dt-label">The panel</p>
            <h2 className={`mt-3 ${H2}`}>Four Sharks. One is there to be unimpressed.</h2>
            <p className="mt-5 max-w-[620px] text-mist-hi">
              The Sharks are simulated judges. Each has its own expertise, investment style, past deals and pet hates, and each scores every idea against named
              frameworks.
            </p>
            <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {TANK_SHARKS.map((sh) => (
                <div key={sh.id} className="dt-shark-host">
                  <SharkPortrait id={sh.id} size={96} />
                  <p className="mt-4 text-lg font-semibold text-foam">{sh.name}</p>
                  <p className={`text-sm font-medium ${sh.contrarian ? "text-coral" : "text-mist-hi"}`}>{sh.role}</p>
                  <p className="mt-2 text-[15px] text-mist">{sh.focus}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- What you leave with ---------- */}
        <section className={`${WRAP} py-20 lg:py-24`}>
          <p className="dt-label">What you leave with</p>
          <h2 className={`mt-3 ${H2}`}>An idea you can hold, and evidence that it is not the average.</h2>
          <div className="mt-12 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {TAKEAWAYS.map((t, i) => (
              <div key={t.title} className="border-t border-line-strong pt-4">
                <span className="dt-num text-sm text-mist">{i + 1}</span>
                <h3 className="mt-2 text-lg">{t.title}</h3>
                <p className="mt-2 text-[15px] text-mist">{t.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Models and the way in ---------- */}
        <section id="models" className="scroll-mt-8 border-t border-line bg-navy">
          <div className={`${WRAP} py-20 lg:py-24`}>
            <p className="dt-label">Models</p>
            <h2 className={`mt-3 ${H2}`}>Three rival models, so you can see where they agree.</h2>
            <p className="mt-5 max-w-[620px] text-mist-hi">
              Where all three land on the same idea, that idea is the average. Keys are read by the server from <code className="dt-num text-sm text-foam">.env.local</code>{" "}
              and never reach the browser. Without keys the whole journey still runs on scripted sample ideas.
            </p>
            <div className="mt-10">
              <ModelLanes />
            </div>
            <div className="mt-12">
              <EnterButtons showHint={false} />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${WRAP} flex flex-col gap-3 py-8 text-sm text-mist sm:flex-row sm:items-center sm:justify-between`}>
          <p>MGMT6114 group project. The Sharks are simulated; their verdicts are a starting point for testing, not proof of a market.</p>
          <p className="flex gap-5">
            <Link href="/classic" className="transition-colors hover:text-foam">
              Earlier research flow
            </Link>
            <Link href="/log" className="transition-colors hover:text-foam">
              Run log
            </Link>
          </p>
        </div>
      </footer>
    </>
  );
}
