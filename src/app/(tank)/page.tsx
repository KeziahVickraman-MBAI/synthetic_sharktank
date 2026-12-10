// The landing page. The visual standard every other screen matches (DESIGN.md section 12).
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { STAGES } from "@/lib/tank/flow";
import { FinMark } from "@/components/tank/Fin";
import { SharkPortrait } from "@/components/tank/SharkPortrait";
import AverageFigure from "@/components/tank/landing/AverageFigure";
import EnterButtons from "@/components/tank/landing/EnterButtons";
import HeroShark from "@/components/tank/landing/HeroShark";
import MethodFold from "@/components/tank/landing/MethodFold";
import ModelLanes from "@/components/tank/landing/ModelLanes";

const TAKEAWAYS = [
  {
    title: "A winning concept",
    text: "Scored by four Sharks on desirability, viability and feasibility, with their reasons and where they disagree.",
  },
  {
    title: "Proof of distance",
    text: "A novelty number for every idea: how far it sits from the average answer any AI suggests.",
  },
  {
    title: "A matched pair to print",
    text: "Two STL files, the obvious design and yours, ready to print side by side.",
  },
  {
    title: "A launch plan",
    text: "Eight weeks in four phases with a pass or fail gate after each, and a one-page Business Model Canvas.",
  },
  {
    title: "A skill to repeat it",
    text: "The procedure, prompts and frameworks as one file, so another agent can run the same process.",
  },
];

/** The Double Diamond (Design Council), as the six stages walk it. */
const DIAMOND = [
  { phase: "Discover and define", stages: "Brief", text: "Open up the problem, then narrow it to one structured brief every model answers." },
  { phase: "Develop", stages: "Explore, Ideas", text: "Open up again on purpose: a playful what-if pushes the ideas away from the average." },
  { phase: "Deliver", stages: "Prototype, Sharks, Plan", text: "Narrow down: build, judge, rework and crown one idea, then plan its launch." },
];

const WRAP = "mx-auto w-full max-w-[1120px] px-6 lg:px-8";
const H2 = "text-2xl sm:text-3xl";

/** A section that opens on demand (DESIGN.md section 10: supporting explanation behind a labelled disclosure). */
function More({ id, title, note, children }: { id?: string; title: string; note: string; children: React.ReactNode }) {
  return (
    <details id={id} className="group scroll-mt-8 border-b border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-5 shrink-0 text-mist transition-transform duration-200 ease-out group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
        <span className="min-w-0">
          <span className="block text-lg font-semibold text-foam">{title}</span>
          <span className="block text-[15px] text-mist">{note}</span>
        </span>
      </summary>
      <div className="pt-2 pb-8 pl-8">{children}</div>
    </details>
  );
}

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
          <a href="#more" className="flex min-h-11 items-center transition-colors hover:text-foam">
            The Sharks and models
          </a>
        </nav>
      </header>

      <main id="main-content">
        {/* ---------- Hero ---------- */}
        <section className={`${WRAP} grid items-center gap-10 pt-10 pb-14 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:pt-20 lg:pb-20`}>
          <div>
            <p className="dt-label">For business owners: AI-enabled hardware products</p>
            <h1 className="mt-4 text-[2.5rem] leading-[1.05] sm:text-6xl">Get past the obvious idea.</h1>
            <p className="mt-6 max-w-[34rem] text-lg text-mist-hi">
              Ask any AI for an AI-enabled hardware product idea and you get the average of everything it has read. Synthetic Shark Tank pushes your ideas away from that average, then measures how far they got.
            </p>
            <div className="mt-8">
              <EnterButtons />
            </div>
          </div>
          <div className="flex items-end justify-center gap-2 sm:gap-4" aria-label="The Sharks who judge your ideas">
            {pictured.map((sh, i) => (
              <HeroShark key={sh.id} id={sh.id} image={sh.image!} alt={sh.alt} name={sh.name} role={sh.role} raised={i === 1} />
            ))}
          </div>
        </section>

        {/* ---------- The journey and what you take away ---------- */}
        <section id="how" className="scroll-mt-8 border-y border-line bg-navy">
          <div className={`${WRAP} grid gap-12 py-14 lg:grid-cols-2 lg:py-16`}>
            <div>
              <h2 className={H2}>The journey in six steps</h2>
              <ol className="mt-6 divide-y divide-line border-y border-line">
                {STAGES.map((st) => (
                  <li key={st.id} className="flex items-baseline gap-4 py-3">
                    <span className="dt-num w-5 shrink-0 text-sm text-mist">{st.n}</span>
                    <span className="min-w-0">
                      <span className="font-semibold text-foam">{st.title}</span>
                      <span className="text-mist-hi">: {st.verb.charAt(0).toLowerCase() + st.verb.slice(1)}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-[15px] text-mist-hi">
                After the Sharks you can loop back to the Prototype to improve an idea and have it judged again. The loop is optional: there are no extra stages you must do.
              </p>
            </div>
            <div>
              <h2 className={H2}>What you take away</h2>
              <ul className="mt-6 divide-y divide-line border-y border-line">
                {TAKEAWAYS.map((t) => (
                  <li key={t.title} className="py-3">
                    <span className="font-semibold text-foam">{t.title}. </span>
                    <span className="text-mist-hi">{t.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- More, on demand: folded away until clicked ---------- */}
        <section aria-label="More about the method" className={`${WRAP} py-10 lg:py-12`}>
          <MethodFold id="more" title="More about the method" note="The Sharks, the models, the course ideas and the Double Diamond. Open it when you want the detail.">
            <More id="sharks" title="Meet the Sharks" note="Four simulated judges. One is there to be unimpressed.">
              <p className="max-w-[620px] text-mist-hi">
                The Sharks are simulated judges. Each has its own expertise, investment style, past deals and pet hates, and each scores every idea against named frameworks.
              </p>
              <div className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {TANK_SHARKS.map((sh) => (
                  <div key={sh.id} className="dt-shark-host">
                    <SharkPortrait id={sh.id} size={96} />
                    <p className="mt-4 text-lg font-semibold text-foam">{sh.name}</p>
                    <p className={`text-sm font-medium ${sh.contrarian ? "text-coral" : "text-mist-hi"}`}>{sh.role}</p>
                    <p className="mt-2 text-[15px] text-mist">{sh.focus}</p>
                  </div>
                ))}
              </div>
            </More>

            <More title="Why every model gives the same answer" note="The problem this course project tackles.">
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <p className="text-mist-hi">
                  A language model answers with what is most likely. Ask three different models for an AI device that remembers what the family said and you get three voice recorders. A better prompt
                  does not fix this. What does is a process that makes the model, and you, explore a playful what-if on purpose, and then checks whether it worked.
                </p>
                <AverageFigure />
              </div>
            </More>

            <More title="The course ideas behind each step" note="Each step makes one idea about creativity visible.">
              <ol className="grid gap-x-12 sm:grid-cols-2">
                {STAGES.map((st) => (
                  <li key={st.id} className="flex gap-4 border-t border-line py-4">
                    <span className="dt-num w-5 shrink-0 pt-0.5 text-sm text-mist">{st.n}</span>
                    <span>
                      <span className="block font-semibold text-foam">
                        {st.title}: {st.label.toLowerCase()}
                      </span>
                      <span className="mt-1 block text-[15px] text-mist-hi">{st.principle}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </More>

            <More title="How it follows the Double Diamond" note="Open up, narrow down, twice.">
              <p className="max-w-[620px] text-mist-hi">
                The Design Council&apos;s Double Diamond has two rounds of opening up and narrowing down: first on the problem, then on the answer. The six steps walk it in order.
              </p>
              <ul className="mt-6 divide-y divide-line border-y border-line">
                {DIAMOND.map((d) => (
                  <li key={d.phase} className="grid gap-1 py-3 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
                    <span>
                      <span className="block font-semibold text-foam">{d.phase}</span>
                      <span className="block text-sm text-mist">{d.stages}</span>
                    </span>
                    <span className="text-[15px] text-mist-hi">{d.text}</span>
                  </li>
                ))}
              </ul>
            </More>

            <More id="models" title="The models" note="Three rival models, so you can see where they agree.">
              <p className="max-w-[620px] text-mist-hi">
                Claude (Anthropic), GLM (Z.ai) and Kimi (Moonshot), each marked by its letter and shape. GLM and Kimi are called through the Hugging Face router with one token. Where all three land on the same idea, that idea is the average. Keys are read by the server from <code className="dt-num text-sm text-foam">.env.local</code> and never reach the browser.
                Without keys the whole journey still runs on scripted sample ideas.
              </p>
              <div className="mt-8">
                <ModelLanes />
              </div>
            </More>
          </MethodFold>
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
