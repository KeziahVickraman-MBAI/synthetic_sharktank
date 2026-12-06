// The landing page. Built first, as the visual standard every other screen matches (DESIGN.md section 12).
import Link from "next/link";
import { Box, FileCode2, Radar, Trophy } from "lucide-react";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { STAGES } from "@/lib/tank/flow";
import { FinMark, SharkSilhouette } from "@/components/tank/Fin";
import DivergenceScene from "@/components/tank/landing/DivergenceScene";
import EnterButtons from "@/components/tank/landing/EnterButtons";
import ModelLanes from "@/components/tank/landing/ModelLanes";

// How deep each stage sits on the dive profile, in metres. Purely thematic.
const DEPTH: Record<string, string> = {
  brief: "0",
  play: "10",
  generate: "20",
  tree: "25",
  map: "40",
  studio: "60",
  sharks: "90",
  report: "120",
};

const TAKEAWAYS = [
  {
    icon: Trophy,
    title: "A winning concept",
    text: "Scored by four Sharks on desirability, feasibility, viability, market need and novelty, with their reasons and their disagreements.",
  },
  {
    icon: Radar,
    title: "Proof of distance",
    text: "A map showing how far each idea sits from the average answer, and how much more varied the platform set is than the baseline.",
  },
  {
    icon: Box,
    title: "A matched pair to print",
    text: "Two STL files: the best baseline design and the best platform design, ready to print side by side.",
  },
  {
    icon: FileCode2,
    title: "A skill to repeat it",
    text: "The procedure, prompts and frameworks as one markdown file, so another agent can run the same process.",
  },
];

export default function Landing() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-6 py-5 lg:px-8">
        <Link href="/" className="flex min-h-11 items-center gap-2.5">
          <FinMark className="size-7 text-cyan" />
          <span className="font-display text-lg font-bold tracking-tight">
            Synthetic Shark Tank
          </span>
        </Link>
        <nav className="flex items-center gap-6 text-sm text-mist">
          <a
            href="#dive"
            className="hidden min-h-11 items-center transition-colors hover:text-foam sm:flex"
          >
            How it works
          </a>
          <a
            href="#sharks"
            className="hidden min-h-11 items-center transition-colors hover:text-foam sm:flex"
          >
            The Sharks
          </a>
          <a
            href="#models"
            className="flex min-h-11 items-center transition-colors hover:text-foam"
          >
            Models
          </a>
        </nav>
      </header>

      <main id="main-content">
        {/* ---------- Hero ---------- */}
        <div className="relative isolate overflow-hidden">
          {/* A Shark at the edge, in the dark, behind everything. */}
          <SharkSilhouette
            className="dt-glide bottom-5 -z-10 w-[280px]"
            style={{ animationDelay: "-12s" }}
          />
          <section className="relative mx-auto grid w-full max-w-[1200px] items-center gap-10 px-6 pt-10 pb-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:px-8 lg:pt-20 lg:pb-36">
            <div>
              <p className="dt-label">A tank for new physical products</p>
              <h1 className="mt-5 text-[2.75rem] leading-[1.02] sm:text-6xl lg:text-7xl">
                Dive past the obvious idea.
              </h1>
              <p className="mt-6 max-w-[34rem] text-lg text-mist-hi">
                Ask any AI for a product idea and you get the average of
                everything it has read. Synthetic Shark Tank pushes your ideas
                away from that average, then measures how far they got.
              </p>
              <div className="mt-10">
                <EnterButtons />
              </div>
            </div>
            <DivergenceScene className="mx-auto w-full max-w-[640px] lg:max-w-none" />
          </section>
        </div>

        {/* ---------- The problem ---------- */}
        <section className="border-y border-line bg-navy/40">
          <div className="mx-auto grid max-w-[1200px] gap-12 px-6 py-20 lg:grid-cols-3 lg:px-8">
            <div>
              <p className="dt-label">The problem</p>
              <h2 className="mt-4 text-3xl sm:text-4xl lg:text-[2.75rem]">
                Regression to the mean.
              </h2>
            </div>
            <p className="text-lg text-mist-hi lg:col-span-2">
              A language model answers with what is most likely. Ask three
              different models for a herb pot and you get three self-watering
              herb pots. Ask a thousand sellers and the marketplace fills with
              the same product. The cure is not a better prompt. It is a process
              that makes the model, and you, do something a little foolish on
              purpose, and then checks whether it worked.
            </p>
          </div>
        </section>

        {/* ---------- The dive: seven stages ---------- */}
        <div className="relative isolate overflow-hidden">
          <SharkSilhouette
            className="dt-glide dt-glide-back top-24 -z-10 w-[240px]"
            style={{ animationDelay: "-30s" }}
          />
          <section
            id="dive"
            className="mx-auto max-w-[1200px] scroll-mt-8 px-6 py-24 lg:px-8"
          >
            <p className="dt-label">How it works</p>
            <h2 className="mt-4 max-w-[640px] text-3xl sm:text-4xl lg:text-[2.75rem]">
              Seven stages down. Each one makes a principle visible.
            </h2>
            <ol className="mt-14 border-l border-line-strong">
              {STAGES.map((st) => (
                <li
                  key={st.id}
                  className={`relative grid gap-x-8 gap-y-2 py-6 pl-8 sm:grid-cols-[7rem_minmax(0,14rem)_minmax(0,1fr)] ${st.id === "tree" ? "sm:ml-10" : ""}`}
                >
                  <span
                    className="absolute top-9 -left-[5px] size-[9px] rounded-full border border-line-strong bg-abyss"
                    aria-hidden
                  />
                  <span className="dt-num pt-1 text-sm text-mist">
                    {DEPTH[st.id]} m{" "}
                    <span className="text-faded">/ {st.n}</span>
                  </span>
                  <span>
                    <span className="block font-display text-2xl font-bold text-foam">
                      {st.title}
                    </span>
                    <span className="mt-1 block text-[15px] text-mist-hi">
                      {st.verb}
                    </span>
                  </span>
                  <span className="text-base text-mist-hi sm:pt-1">
                    {st.principle}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ---------- The panel ---------- */}
        <section
          id="sharks"
          className="scroll-mt-8 border-y border-line bg-navy/40"
        >
          <div className="mx-auto max-w-[1200px] px-6 py-24 lg:px-8">
            <p className="dt-label">The panel</p>
            <h2 className="mt-4 max-w-[640px] text-3xl sm:text-4xl lg:text-[2.75rem]">
              Four Sharks. One is paid to be unimpressed.
            </h2>
            <p className="mt-5 max-w-[640px] text-mist-hi">
              The Sharks are simulated judges. Each is loaded from a knowledge
              graph of expertise, investment style, past deals and pet hates,
              and each scores every idea against named frameworks.
            </p>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TANK_SHARKS.map((sh) => (
                <div
                  key={sh.id}
                  className={`dt-solid p-6 ${sh.contrarian ? "border-coral/50" : ""}`}
                >
                  <FinMark
                    className={`size-9 ${sh.contrarian ? "text-coral" : "text-mist-hi"}`}
                  />
                  <p className="mt-5 font-display text-2xl font-bold">
                    {sh.name}
                  </p>
                  <p
                    className={`mt-1 text-sm font-medium ${sh.contrarian ? "text-coral" : "text-mist-hi"}`}
                  >
                    {sh.role}
                  </p>
                  <p className="mt-4 text-[15px] text-mist">{sh.focus}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- What you leave with ---------- */}
        <section className="mx-auto max-w-[1200px] px-6 py-24 lg:px-8">
          <p className="dt-label">What you surface with</p>
          <h2 className="mt-4 max-w-[640px] text-3xl sm:text-4xl lg:text-[2.75rem]">
            An idea you can hold, and the evidence that it is not the average.
          </h2>
          <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {TAKEAWAYS.map((t) => (
              <div key={t.title}>
                <t.icon className="size-6 text-mist-hi" aria-hidden />
                <h3 className="mt-4 text-xl">{t.title}</h3>
                <p className="mt-2 text-[15px] text-mist">{t.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Models and the way in ---------- */}
        <section
          id="models"
          className="scroll-mt-8 border-t border-line bg-navy/40"
        >
          <div className="mx-auto max-w-[1200px] px-6 py-24 lg:px-8">
            <p className="dt-label">Models</p>
            <h2 className="mt-4 max-w-[640px] text-3xl sm:text-4xl lg:text-[2.75rem]">
              Three rival models, so you can see where they agree.
            </h2>
            <p className="mt-5 max-w-[640px] text-mist-hi">
              Where all three land on the same idea, that idea is the average.
              Keys are read by the server from{" "}
              <code className="dt-num text-sm text-foam">.env.local</code> and
              never reach the browser. Without keys the whole journey still runs
              on scripted sample ideas.
            </p>
            <div className="mt-12">
              <ModelLanes />
            </div>
            <div className="mt-14">
              <EnterButtons showHint={false} />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-6 py-8 text-sm text-mist sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <p>
            MGMT6114 group project. The Sharks are simulated; their verdicts are
            a starting point for testing, not proof of a market.
          </p>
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
