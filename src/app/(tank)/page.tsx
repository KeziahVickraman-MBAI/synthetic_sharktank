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
import { ModelChoice, References, ScoresExplained, SharkPersonas, SharkRoles } from "@/components/tank/landing/Resources";

const TAKEAWAYS = [
  {
    title: "A winning concept",
    text: "Scored by four Sharks on desirability, viability and feasibility, with their reasons and where they disagree.",
  },
  {
    title: "Evidence of difference",
    text: "A comparison with baseline AI answers, with the method and its limits explained.",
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
          <a href="#resources" className="hidden min-h-11 items-center transition-colors hover:text-foam sm:flex">
            Resources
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
              Turn a business problem into a distinctive AI hardware concept. Explore unexpected directions, compare ideas, and leave with a prototype and a plan to test your strongest option.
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
              <h2 className={H2}>From problem to a testable concept</h2>
              <p className="mt-4 text-lg text-mist-hi">Frame your problem. Explore possibilities. Choose what to test.</p>
              <details className="mt-5"><summary className="min-h-11 cursor-pointer font-medium text-mist-hi">See the six steps</summary>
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
                You can inspect and print a prototype before judging, or go straight to the Sharks. After feedback, return to improve an idea and judge it again.
              </p>
              </details>
            </div>
            <div>
              <h2 className={H2}>Your project, ready to develop</h2>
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

            <More title="Why AI ideas can feel familiar" note="The problem this course project tackles.">
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <p className="text-mist-hi">
                  Language models can converge on familiar solutions. Changing the prompt can help; this project adds a structured process: try an unexpected what-if, develop alternatives, then compare them with baseline answers to see what changed.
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
                Claude (Anthropic), GLM (Z.ai) and Kimi (Moonshot), each marked by its letter and shape. The models answer the same brief so their suggestions can be compared. Baseline answers provide a reference for the novelty measurement. A sample run uses scripted ideas and is labelled throughout.
              </p>
              <div className="mt-8">
                <ModelLanes />
              </div>
            </More>
          </MethodFold>
        </section>

        {/* ---------- Resources and model training: last on the page, folded like the method ---------- */}
        <section aria-label="Resources and model training" className={`${WRAP} pb-12 lg:pb-16`}>
          <MethodFold id="resources" title="Resources and model training" note="How every score is worked out, which models we use and why, how the Sharks are built, and every source.">
            <More id="scores" title="Metrics and scores" note="What novelty and the shelf index mean, and how every score is calculated.">
              <ScoresExplained />
            </More>
            <More id="model-choice" title="Model choice" note="Which models do what, and why these ones.">
              <ModelChoice />
            </More>
            <More id="shark-roles" title="Shark roles and rationale" note="Why these four Sharks, and what each one owns.">
              <SharkRoles />
            </More>
            <More id="shark-personas" title="Shark personas and why they are needed" note="How the personas are grounded in real decisions, without fine-tuning.">
              <SharkPersonas />
            </More>
            <More id="references" title="References and resources" note="Frameworks, models, the product shelf and every Shark source, with links.">
              <References />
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
