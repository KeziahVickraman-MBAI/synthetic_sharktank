// The landing page. The visual standard every other screen matches (DESIGN.md section 12).
import Link from "next/link";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { STAGES } from "@/lib/tank/flow";
import { FinMark } from "@/components/tank/Fin";
import EnterButtons from "@/components/tank/landing/EnterButtons";
import HeroShark from "@/components/tank/landing/HeroShark";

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

const WRAP = "mx-auto w-full max-w-[1120px] px-6 lg:px-8";
const H2 = "text-2xl sm:text-3xl";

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
          <a href="#resource-and-model-training" className="flex min-h-11 items-center transition-colors hover:text-foam">Resources</a>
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
