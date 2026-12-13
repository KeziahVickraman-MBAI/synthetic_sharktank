import "server-only";
// The methodology report (/resources), arranged by the screens of the app so a question in a
// presentation can be answered with "see Figure N". Each screen: a diagram, a worked example from
// the built-in sample run, three short notes, and the full method folded away underneath.
import type { ReactNode } from "react";
import { TANK_SHARKS, SHARK_DISCLAIMER } from "../../../config/tank/sharks";
import { SHELF } from "../../../config/tank/shelf";
import { REFERENCE_GROUPS, REFERENCE_PATTERN, REFERENCE_SOURCES } from "../../../config/tank/referenceProducts";
import { LENS_FRAMEWORKS, ANCHOR_BANDS } from "../../../config/tank/frameworks";
import { TEMPERATURE } from "../../../config/tank/openModels";
import { DESIGN_METHODS, DESIGN_METHODS_SOURCE, DESIGN_MODES, INNOVATION_TYPES, METHOD_LINKS, type LinkStatus } from "../../../config/tank/design-methods";
import { allPersonas } from "@/lib/tank/sharks";
import { loadCaseBook } from "@/lib/tank/sharkCases";
import { DESIGN_DIMENSIONS } from "@/lib/tank/designReview";
import { fixtureSession } from "@/lib/tank/demo/fixture";
import { STAGES } from "@/lib/tank/flow";
import { SAMPLE_ANSWERS, SAMPLE_POINTS, baselineKey, defaultQuestion } from "@/lib/tank/ask";
import { askPracticalityKey, chatVersusIdeas, practicalityKey, sampleAskPracticality, samplePracticality, sharkPracticality } from "@/lib/tank/practicality";
import type { AskRun, TankSession } from "@/lib/tank/types";
import PracticalityMatrix from "./ideas/PracticalityMatrix";
import { BoardDiagram, BriefMock, C, DesignTree, Figure, GapBars, JourneyDiagram, ModelMatrix, NoveltyRings, PracticalityScale, PushCards, QuadrantGuide, SharkPanel, SharkTotals, ScreenNotes, type TotalExample } from "./resources/Figures";

const REPO = "https://github.com/KeziahVickraman-MBAI/synthetic_sharktank";
const source = (path: string) => `${REPO}/blob/main/${path}`;
function Ref({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="dt-link break-words">{children}<span className="sr-only"> (opens in a new tab)</span></a>;
}
function Formula({ children }: { children: ReactNode }) {
  return <p className="phone-fit overflow-x-auto rounded-lg border border-line bg-navy px-4 py-3 font-mono text-sm text-foam">{children}</p>;
}
function Table({ headings, rows }: { headings: string[]; rows: ReactNode[][] }) {
  return <div className="phone-fit overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[540px] border-collapse text-left text-sm">
    <thead className="bg-ocean text-foam"><tr>{headings.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={i} className="border-t border-line">{row.map((cell, j) => <td key={j} className="px-4 py-3 align-top">{cell}</td>)}</tr>)}</tbody>
  </table></div>;
}
/** The full method, folded away under the figures (it still prints: report.css). */
function More({ title = "Full method", children }: { title?: string; children: ReactNode }) {
  return <details className="report-more rounded-lg border border-line px-4">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-mist-hi">{title}</summary>
    <div className="space-y-4 pb-4 text-[15px] leading-relaxed text-mist-hi">{children}</div>
  </details>;
}
/** One screen of the app, named and explained as the app itself does (src/lib/tank/flow.ts). */
const stage = (id: (typeof STAGES)[number]["id"]) => {
  const k = STAGES.findIndex((x) => x.id === id);
  return { n: k + 1, title: STAGES[k].title, concept: STAGES[k].concept };
};
function Screen({ id, children }: { id: (typeof STAGES)[number]["id"]; children: ReactNode }) {
  const { n, title, concept } = stage(id);
  return <section id={`screen-${n}`} className="report-topic scroll-mt-8 space-y-5 border-t border-line pt-10">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[.14em]" style={{ color: C.idea }}>Screen {n}</p>
      <h2 className="text-3xl font-semibold tracking-tight text-foam">{title}</h2>
      <p className="mt-1 text-[15px] text-mist">{concept}</p>
    </header>
    {children}
  </section>;
}
function Topic({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return <section id={id} className="report-topic scroll-mt-8 space-y-5 border-t border-line pt-10">
    <header><h2 className="text-2xl font-semibold tracking-tight text-foam">{title}</h2><p className="mt-1 text-sm text-mist">{note}</p></header>
    {children}
  </section>;
}

/** How each link status of the design-methods graph is shown. */
const STATUS: Record<LinkStatus, { label: string; color: string }> = {
  engine: { label: "in the engine", color: "#2f6f5e" },
  new: { label: "new", color: "#1557d6" },
  needs_input: { label: "needs observations", color: "#8a5a00" },
};

const first = (t: string) => (t.split(/(?<=[.!?:])\s/)[0] ?? t).replace(/:$/, ".");

/** The sample run as the Ideas screen shows it: practicality estimates, and a Claude chat run on the map. */
function sampleRun(): TankSession {
  // A fixed date: this page is prerendered at build time, where `new Date()` is not allowed.
  const s = fixtureSession("resources-sample", "2026-01-01T00:00:00.000Z");
  for (const i of s.ideas) i.practicality = { ...samplePracticality(i), input: practicalityKey(s, i), model: "sample", sample: true, at: s.created_at };
  const run: AskRun = {
    id: "sample-chat", at: s.created_at, model: "claude", served_model: "demo", question: defaultQuestion(s.brief), demo: true,
    baseline_key: baselineKey(s), engine: "sample", note: null,
    ideas: SAMPLE_ANSWERS.map(({ name, pitch, description, form }) => ({ name, pitch, description, form, x: SAMPLE_POINTS[name]?.x ?? null })),
  };
  for (const a of run.ideas) a.practicality = { ...sampleAskPracticality(a), input: askPracticalityKey(s, a), model: "sample", sample: true, at: s.created_at };
  s.ask = [run];
  return s;
}

/** The Q&A index: likely questions, and the figure that answers each. */
export const QUESTIONS: [string, number][] = [
  ["Which AI models make the ideas?", 4],
  ["What is “the obvious answer” you compare against?", 4],
  ["How is novelty calculated?", 5],
  ["Is novelty measured against the real products you fed in?", 5],
  ["How do you push the ideas away from the average answer?", 4],
  ["Do you use SCAMPER or TRIZ?", 4],
  ["Which of the 101 Design Methods does the engine use?", 13],
  ["Are your ideas really more novel than just asking ChatGPT or Claude?", 7],
  ["How is practicality scored?", 6],
  ["What do the four corners of the map mean?", 11],
  ["What makes a prototype printable?", 8],
  ["Are the four Sharks four different AIs?", 9],
  ["How is a Shark total worked out?", 10],
  ["Did you train a model?", 12],
];

export default function ResourceReport() {
  const book = loadCaseBook();
  const personas = allPersonas();
  const s = sampleRun();
  const name = (id: string) => s.ideas.find((i) => i.id === id)?.name ?? id;
  const sharkName = (id: string) => TANK_SHARKS.find((x) => x.id === id)?.name ?? id;
  const vs = chatVersusIdeas(s);
  const panel = s.panel!;

  // Worked examples, straight from the sample run.
  const docSlip = s.ideas.find((i) => i.name === "Doc Slip")!;
  const docRank = panel.ranking.find((r) => r.idea_id === docSlip.id)!;
  const practicalExample = { name: docSlip.name, estimate: samplePracticality(docSlip).score, viability: docRank.lens.viability, feasibility: docRank.lens.feasibility, shark: sharkPracticality(s, docSlip) ?? 0 };
  const totalOf = (ideaId: string, tag: string): TotalExample => {
    const r = panel.ranking.find((x) => x.idea_id === ideaId)!;
    const scores = panel.evaluations.filter((e) => e.idea_id === ideaId).map((e) => ({ shark: sharkName(e.shark_id), d: e.scores.desirability, v: e.scores.viability, f: e.scores.feasibility }));
    return { name: name(ideaId), tag, scores, lens: r.lens, penalty: r.penalty, total: r.total };
  };
  const totals = [totalOf(panel.ranking[0].idea_id, "· top of the sample panel"), ...(panel.control_id ? [totalOf(panel.control_id, "· the control: the most typical obvious answer")] : [])];
  const analogyIdea = s.ideas.find((i) => i.analogy);
  const persona = s.brief!.persona;
  const pushes = [
    { kind: "What-if", title: s.brief!.provocation?.title ?? "A playful what-if", text: s.brief!.provocation?.text ?? "" },
    { kind: "Persona", title: persona?.name ?? "A person from another world", text: persona?.lens ?? "" },
    { kind: "Distant analogy", title: analogyIdea ? `For “${analogyIdea.name}”` : "One domain per idea", text: analogyIdea?.analogy ?? "" },
  ];

  return <article className="space-y-14">
    <section id="journey" className="space-y-5">
      <Figure n={1} title="The six screens, and what each one produces" caption="Click a screen to jump to its explanation. The ideas, scores and verdicts below come from the built-in sample run unless marked illustrative.">
        <JourneyDiagram screens={STAGES.map((x) => ({ id: x.id, title: x.title }))} />
      </Figure>
      <p className="max-w-3xl text-[15px] leading-relaxed text-mist-hi">We use pretrained models and do not change their weights. “Training” here means the prompts, reference products, Shark personas and scoring rules that guide them (Figure 12).</p>
    </section>

    {/* ---------- Screen 1 ---------- */}
    <Screen id="brief">
      <Figure n={2} title="The brief feeds every model call">
        <BriefMock fields={[
          { label: "Target user", text: first(s.brief!.target_user) },
          { label: "Problem", text: first(s.brief!.problem) },
          { label: "Context of use", text: first(s.brief!.context_of_use) },
          { label: "Constraints", text: s.brief!.constraints.slice(0, 2).join(" · ") },
        ]} />
      </Figure>
      <ScreenNotes
        see={<p>Four fields, a budget and the constraints, confirmed before anything is generated.</p>}
        behind={<p>The same brief text goes to every model, so differences between ideas come from the pushes and the models, not from different inputs.</p>}
        asked={<p>“Why so structured?” A loose prompt gives loose ideas; fixed fields make runs comparable.</p>}
      />
    </Screen>

    {/* ---------- Screen 2 ---------- */}
    <Screen id="play">
      <Figure n={3} title="Three pushes every idea must use (sample run)">
        <PushCards cards={pushes} />
      </Figure>
      <ScreenNotes
        see={<p>Cards to pick a what-if and an optional persona from another world.</p>}
        behind={<p>The code also gives each idea one distant domain, a familiar form and a main sensing signal, so models cannot fall back on the usual clip-on recorder.</p>}
        asked={<p>“Isn’t that random?” It is deliberate: asked plainly, models give the most common answer (Figure 7 shows how common).</p>}
      />
    </Screen>

    {/* ---------- Screen 3 ---------- */}
    <Screen id="generate">
      <Figure n={4} title="Who writes what on the board" caption="With Claude, GLM and Kimi all connected, each writes one idea per industry and the obvious answers rotate. A failed job is logged and left empty, never filled with scripted ideas.">
        <BoardDiagram />
      </Figure>
      <Figure n={5} title="Novelty is distance from the obvious answers">
        <NoveltyRings />
      </Figure>
      <Figure n={6} title="Practicality: an AI estimate, replaced by the Sharks’ score">
        <PracticalityScale example={practicalExample} />
      </Figure>
      <Figure n={7} title="The Ideas map, with a direct Claude chat on it (sample run)" caption={<>Two groups only. Blue dots: our engine. Purple diamonds: plain AI asked directly (the obvious answers per industry and the direct Claude chat). Ringed and named: kept ideas. On the live screen you can point at any dot to keep or open it, and “See where this places on the map” highlights a chat run.</>}>
        {vs.ideas !== null && vs.chat !== null && <div className="mb-5"><GapBars ideas={vs.ideas} chat={vs.chat} chatLabel="Claude chat" /></div>}
        <PracticalityMatrix session={s} highlightRun="sample-chat" />
      </Figure>
      <ScreenNotes
        see={<p>Industries of ideas, the map (Figure 7), Keep on up to four, and “Compare with AI chat”.</p>}
        behind={<p>Our ideas are written with the antialgorithm method (a seed per idea, the default named and avoided). Embeddings measure novelty against the obvious answers; one batch call estimates practicality for ideas and chat answers alike. “Who made these ideas”, under the map, names the models that answered.</p>}
        asked={<><p>“Is the gap fair?” Same yardstick, same formula, same practicality model for both. The method is given to our ideas only, never to the chat or the obvious answers.</p><p>Be open that the idea prompt is told to avoid the plain chat’s answers and to move off the default, so part of the gap is by design.</p></>}
      />
      <More>
        <p><strong className="text-foam">How our ideas are pushed: the antialgorithm method.</strong> From version 1.5 of the ideas prompt, every idea on the board is written with the method of <Ref href="https://github.com/mankidev/antialgorithm">antialgorithm</Ref> (MIT licence, by mankidev), a skill that stops the safe, average pick a model reaches for first. Before each idea the model names the default answer and does not make it. The server rolls a seed for each idea (a verb, a constraint, a scale, a pressure, a setting and an everyday object, never repeated in a session) so the start point comes from outside the model’s own taste. Ideas in one batch must differ in kind, each choice needs a one-sentence reason from the brief, and swapping a cliché for its opposite does not count. Each idea names its main “move”; moves already used are listed so later rounds do not repeat them. The seeds and moves are in the run log.</p>
        <p><strong className="text-foam">TRIZ: new and buildable.</strong> From version 1.6, each idea also gets one of Altshuller’s 40 TRIZ inventive principles, never repeated in a session while the list allows. Moving far from the obvious answer tends to make an idea harder to build, so the model names the brief’s contradiction (better at one thing it needs makes it worse at another) and uses the principle to keep both sides, instead of trading the new part away. On the Ideas screen, “Make it buildable (TRIZ)” runs the same idea on a moonshot. SCAMPER is not used for generation: its moves (substitute, combine, adapt) mostly vary existing products, which is close to what a plain chat already gives.</p>
        <p><strong className="text-foam">Ten Types of Innovation: different in kind.</strong> From version 1.7, each idea in an area is handed a different innovation type from the Ten Types framework (101 Design Methods, method 1.7): {INNOVATION_TYPES.map((t) => t.name.toLowerCase()).join(", ")}. The idea stays a physical AI device; the type says where its main new part lies, so the three ideas of an area differ in kind and not only in wording. The two internal types (structure, process) are left out because they do not apply to a product sold online. See Figure 13 for every design method the engine uses.</p>
        <p><strong className="text-foam">Two candidates, the more novel kept.</strong> In a live run every slot is asked twice at once, with a different seed and TRIZ principle; when all answers are back, each candidate is measured against the plain answers (same yardstick and distance as the novelty score, word-based if the embedding service does not answer within 6 seconds) and the one further out is kept, idea by idea. If a backup model wrote one candidate, the whole set further out is kept so every idea names its real model. The run log records both names and both distances. This doubles the idea calls of our engine, not the wait. Sample runs are scripted and keep one candidate.</p>
        <p><strong className="text-foam">What does not get it.</strong> The direct AI chat and the “what any AI suggests” answers are asked plainly, with their own unchanged prompts (a test checks this), so the map compares our method with a plain question.</p>
        <p><strong className="text-foam">The yardstick.</strong> Each industry’s obvious answer (one plainly asked idea, written by the models in turn) plus, in a live run, Claude’s 3–5 answers to the brief asked as a plain chat question. The chat answers set the centre and radius but are not plotted as points. It is the average of these answers in meaning, not “ideas the models agree on”.</p>
        <p><strong className="text-foam">Not the reference products.</strong> Novelty is not measured against the {REFERENCE_GROUPS.reduce((n, g) => n + g.products.length, 0)} real AI gadgets the team fed in (see “Products fed to the idea generator”). Those set the quality bar inside the prompt and are shown beside each idea as its closest existing products (by shared words), but no distance to them enters any score. The question the map answers is “how far from what an AI says when asked plainly”, not “how far from what is already on sale”.</p>
        <Formula>cosine distance(a, b) = 1 − dot(a, b) / (‖a‖ × ‖b‖)</Formula>
        <Formula>novelty = clamp(round(100 × (distance / R − 0.5) / 2.5), 0, 100)</Formula>
        <p>Scores are relative to one run, not “60% original”, and not comparable across briefs. If R is effectively zero the code returns 0 at the centre and 100 elsewhere (a degenerate case). If the embedding service is unreachable a word-matching fallback (512 numbers, labelled “lexical (fallback)”) is used; it notices wording, not meaning.</p>
        <Table headings={["Practicality stage", "Calculation", "Meaning"]} rows={[
          ["AI estimate", "One batch call scores each idea and chat answer 0–100 against budget, size and build limits. Novelty and product similarity are left out. Chat answers have no dimensions, so they are judged on text.", "A plausibility judgement. A changed brief makes it stale; missing ones can be retried."],
          ["Shark score", "(average viability + average feasibility) / 2 × 10, rounded.", "Only kept ideas with a current verdict move; the arrow and run log keep the change."],
        ]} />
        <p><strong className="text-foam">The chat comparison.</strong> “Compare with AI chat” sends the question unchanged to Claude or GPT (3–5 product ideas). Answers are scored with the same centre, radius and formula. The summary states the gap when our ideas are 10+ points further out, says “about as far” within 10, and says so when the chat is further out. A run is drawn only while its yardstick is unchanged. Limits: the idea prompt lists the plain chat answers as off-limits; a run has few answers, so a few points is noise.</p>
        <Table headings={["Other measure", "Calculation"]} rows={[
          ["Diversity", "Mean cosine distance across every pair in a set."],
          ["Diversity uplift", "Our ideas’ diversity ÷ the obvious answers’ diversity."],
          ["Rarity", "Mean distance to the three nearest neighbours; rank 1 is the most distant."],
          ["Model agreement", "Smallest distance to an idea from another model; centre gaps between models’ centroids."],
        ]} />
        <p><Ref href={source("src/lib/tank/novelty.ts")}>Novelty maths</Ref> · <Ref href={source("src/lib/tank/noveltyServer.ts")}>Yardstick and embedding</Ref> · <Ref href={source("src/lib/tank/practicality.ts")}>Practicality and chat comparison</Ref> · <Ref href={source("prompts/tank_practicality.v1.0.md")}>Practicality prompt</Ref> · <Ref href={source("src/lib/tank/ideaBoard.ts")}>Board plan</Ref> · <Ref href={source("prompts/tank_area_ideas.v1.7.md")}>Ideas prompt v1.7</Ref> · <Ref href={source("config/tank/antialgorithm.ts")}>Antialgorithm seeds</Ref> · <Ref href={source("config/tank/triz.ts")}>TRIZ principles</Ref> · <Ref href={source("vendor/antialgorithm/SKILL.md")}>The skill (vendored)</Ref></p>
      </More>
    </Screen>

    {/* ---------- Screen 4 ---------- */}
    <Screen id="studio">
      <Figure n={8} title="Two separate checks on each kept idea">
        <DesignTree dims={DESIGN_DIMENSIONS.map((d) => ({ key: d.key, label: d.label, question: d.question, parent: d.parent }))} />
      </Figure>
      <ScreenNotes
        see={<p>A 3D model you can turn, sliders for its key sizes, design scores and a print check.</p>}
        behind={<p>A model writes a shape program; our 3D engine builds and measures it. Scores are judgement; the print check is measurement.</p>}
        asked={<p>“Does it work?” It proves a printable form, not working electronics or safety.</p>}
      />
      <More>
        <p>Live design reviews receive the idea, shape program, dimensions, parts and engine measurements, and return six scores 1–10 with reasons. They are tied to the model’s hash, so a change makes them stale. Sample mode uses fixed heuristics (<Ref href={source("src/lib/tank/designReview.ts")}>formulas</Ref>).</p>
        <Table headings={["Engine metric", "Rule"]} rows={[
          ["Printable", "Watertight, exactly one solid, positive volume, fits 220 × 220 × 250 mm, ≥ 60 mm² flat bed contact."],
          ["Weight", "cm³ × 1.24 × 0.35 (PLA, shells plus ~20% infill)."],
          ["Overhang", "Share of surface facing > 45° down; above 15% warns about supports."],
        ]} />
        <p><Ref href={source("backend/app/report.py")}>Print-report calculations</Ref></p>
      </More>
    </Screen>

    {/* ---------- Screen 5 ---------- */}
    <Screen id="sharks">
      <Figure n={9} title="The panel">
        <SharkPanel sharks={TANK_SHARKS.map((x) => ({ id: x.id, name: x.name, role: x.role, home: x.home, intro: x.intro }))} />
      </Figure>
      <Figure n={10} title="How a total is worked out (sample run)" caption="The control is the most typical obvious answer, judged alongside our ideas as a check on the panel: Snarks marks it down as generic.">
        <SharkTotals examples={totals} />
      </Figure>
      <ScreenNotes
        see={<p>Snarks’ introduction, four scorecards, a ranking, disagreements and a recommendation.</p>}
        behind={<p>The ranking is computed in code; the model only writes the reasons and the recommendation paragraph.</p>}
        asked={<><p>“Four AIs?” One model, four personas (Figure 9).</p><p>A Shark that times out gets a labelled sample verdict.</p></>}
      />
      <More>
        {LENS_FRAMEWORKS.map((lens) => <div key={lens.id} className="space-y-2"><h3 className="font-semibold text-foam">{lens.label}: {lens.gloss}</h3><Table headings={["Score", "Anchor given to the judges"]} rows={ANCHOR_BANDS.map((band) => [band.range, lens.anchors[band.id]])} /></div>)}
        <Formula>lens average = mean of the Sharks’ scores on that lens (1 decimal)</Formula>
        <Formula>total = max(0, desirability + viability + feasibility − Snarks’ penalty)</Formula>
        <p>Only Snarks can subtract 0–10 for a generic idea; a live reply with no penalty for an idea at novelty ≤ 35 is sent back. Rank by total, then lower penalty, then fewer “out” votes. A gap of 3+ points between Sharks on one lens is shown as a disagreement. Judges see numbered ideas without the generating model’s name.</p>
        <p><Ref href={source("src/lib/tank/panel.ts")}>Ranking and validation</Ref> · <Ref href={source("config/tank/frameworks.ts")}>Scoring anchors</Ref> · <Ref href={source("src/lib/tank/demo/panel.ts")}>Sample scoring</Ref></p>
      </More>
    </Screen>

    {/* ---------- Screen 6 ---------- */}
    <Screen id="report">
      <Figure n={11} title="Reading the map’s four corners">
        <QuadrantGuide />
      </Figure>
      <ScreenNotes
        see={<p>The winner’s launch plan, the showcase of moonshots and a printable project report.</p>}
        behind={<p>The report carries the map, the estimate → Shark movements and every kept idea’s references.</p>}
        asked={<p>“Why keep moonshots?” They are the most novel; showing them is the point of the exercise.</p>}
      />
    </Screen>

    {/* ---------- Models ---------- */}
    <Topic id="resource-models" title="Models and what “training” means" note="Which model does which job, and what we did instead of training.">
      <Figure n={12} title="Which model does which job">
        <ModelMatrix cols={["Claude", "GLM", "Kimi", "GPT", "bge-small"]} rows={[
          { job: "Ideas on the board (antialgorithm, TRIZ, Ten Types)", marks: ["yes", "yes", "yes", null, null] },
          { job: "Obvious answer per industry", marks: ["in turn", "in turn", "in turn", null, null] },
          { job: "Plain chat answer (yardstick)", marks: ["yes", null, null, null, null] },
          { job: "Backup for a slow GLM/Kimi job", marks: ["yes", null, null, null, null] },
          { job: "“Compare with AI chat” box", marks: ["option", null, null, "option", null] },
          { job: "Play cards, practicality, 3D shape", marks: ["default", "fallback", "fallback", null, null] },
          { job: "The four Sharks", marks: ["default", "option", "option", null, null] },
          { job: "Novelty (embeddings)", marks: [null, null, null, null, "yes"] },
        ]} />
        <p className="mt-5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white" style={{ background: C.ink }}>This app does not train or fine-tune any model. “Training” here means the four steps below.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          {[["1 · Pretraining", "Done by each provider. Not us."], ["2 · Prompting", "Versioned prompts: brief, task, schema, pushes, the antialgorithm method, TRIZ and the Ten Types for our ideas."], ["3 · Reference retrieval", "Shark cases and reference products added at run time. No weights change."], ["4 · Evaluation", "Replies checked; distances, totals and geometry computed in code."]].map(([t, d]) => <div key={t} className="rounded-lg p-3" style={{ background: C.soft }}><p className="font-semibold" style={{ color: C.ink }}>{t}</p><p className="text-sm" style={{ color: C.mute }}>{d}</p></div>)}
        </div>
      </Figure>
      <More>
        <p>Model ids are set by deployment configuration; the served model in the run log is authoritative. GLM and Kimi use temperature {TEMPERATURE.ideas} for ideas and {TEMPERATURE.sharks} for the Sharks; Claude keeps its default. On-screen jobs ask for quick answers (Claude at low effort; GLM and Kimi without their thinking pass). Sample mode uses scripted ideas, chat answers, estimates and verdicts. For an audit keep the session export and run log: model served, prompt versions, timestamps, embedding engine and any sample fallback. Repeating a live run can give different results. On the Ideas map, “Who made these ideas” lists the models that actually answered for our ideas, the obvious answers and the direct chat, read from what each idea recorded (so a Claude backup is shown as Claude).</p>
        <p>The antialgorithm method changes no weights either: it is prompting (the method in the ideas prompt) plus code (the seeds rolled by the server and the moves kept in the run log). Only the ideas prompt uses it.</p>
        <p><Ref href={source("src/lib/tank/llm.ts")}>Model routing</Ref> · <Ref href={source("config/tank/openModels.ts")}>Open-model settings</Ref> · <Ref href={`${REPO}/tree/main/prompts`}>All versioned prompts</Ref></p>
      </More>
    </Topic>

    {/* ---------- Design methods ---------- */}
    <Topic id="resource-methods" title="Design methods behind the engine" note={`The ${DESIGN_METHODS.length} methods of ${DESIGN_METHODS_SOURCE.author}’s “101 Design Methods”, linked to the part of the app that does each job.`}>
      <Figure n={13} title="The design-methods knowledge graph" caption={<>Each link names the closest method in the book for a feature of this app; it does not claim the feature follows the book step by step. Method names and numbers are from the book’s table of contents; the descriptions are ours. <Ref href={DESIGN_METHODS_SOURCE.url}>{DESIGN_METHODS_SOURCE.title}</Ref> ({DESIGN_METHODS_SOURCE.publisher}, {DESIGN_METHODS_SOURCE.year}).</>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {DESIGN_MODES.map((mode) => {
            const methods = DESIGN_METHODS.filter((x) => x.id.startsWith(`${mode.n}.`));
            const linked = methods.filter((x) => METHOD_LINKS.some((l) => l.method === x.id));
            return <div key={mode.n} className="rounded-lg p-3" style={{ background: C.soft }}>
              <p className="font-semibold" style={{ color: C.ink }}>{mode.n} · {mode.name}</p>
              <p className="text-xs" style={{ color: C.mute }}>{linked.length} of {methods.length} methods linked</p>
              <ul className="mt-2 space-y-1 text-sm">{linked.map((x) => { const l = METHOD_LINKS.find((y) => y.method === x.id)!; return <li key={x.id}><span className="mr-1.5 rounded px-1 text-[11px] font-semibold text-white" style={{ background: STATUS[l.status].color }}>{STATUS[l.status].label}</span><span style={{ color: C.ink }}>{x.id} {x.name}</span><span className="block text-xs" style={{ color: C.mute }}>{l.feature}</span></li>; })}</ul>
            </div>;
          })}
        </div>
      </Figure>
      <More title="Every link, and the methods not used">
        <Table headings={["Method", "Status", "Where in the app", "How it does the job"]} rows={METHOD_LINKS.map((l) => [`${l.method} ${DESIGN_METHODS.find((x) => x.id === l.method)!.name}`, STATUS[l.status].label, <span key={l.method}>{l.feature}<span className="block text-xs text-mist">{l.where}</span></span>, l.how])} />
        <p><strong className="text-foam">Waiting for real observations.</strong> POEMS and Five Human Factors would frame the team’s own observations of busy parents; Observations to Insights, Design Principles Generation and Principles to Opportunities would then turn them into principles the ideas prompt starts from. They are not used until real observations are added: the app does not invent research.</p>
        <p><strong className="text-foam">Not used</strong> ({DESIGN_METHODS.filter((x) => !METHOD_LINKS.some((l) => l.method === x.id)).length}): {DESIGN_METHODS.filter((x) => !METHOD_LINKS.some((l) => l.method === x.id)).map((x) => `${x.id} ${x.name}`).join(" · ")}. Most are research, workshop or organisation methods a team does in person, outside an app.</p>
        <p><Ref href={source("config/tank/design-methods.ts")}>The graph as data</Ref> · <Ref href={source("prompts/tank_area_ideas.v1.7.md")}>Ideas prompt v1.7</Ref></p>
      </More>
    </Topic>

    {/* ---------- Limits ---------- */}
    <Topic id="resource-limits" title="Limits we say out loud" note="Short answers for the hard questions.">
      <ul className="grid gap-3 md:grid-cols-2">
        {[
          ["Novelty is relative", "It compares ideas within one run against what AI suggests. It is not patent novelty or proof of a market gap."],
          ["The gap is partly by design", "The idea prompt avoids the plain chat’s answers and uses the antialgorithm method and TRIZ, and live runs keep the more novel of two candidates; the chat gets none of this. The map shows the method working, not a blind test."],
          ["Not against what is on sale", "Novelty is distance from what AI suggests, not from the real products fed in. A high score does not mean no such product exists."],
          ["Practicality is an estimate", "A model’s plausibility judgement until the Sharks score it; not engineering validation."],
          ["Sharks are simulated", "One model, four personas. “In” and “out” are positions for discussion, not funding offers."],
          ["Printable is not working", "The print check proves a buildable form, not electronics, safety or comfort."],
          ["Runs vary", "Live models give different answers each time; the run log records exactly what was served."],
        ].map(([t, d]) => <li key={t} className="rounded-lg border-l-4 p-4" style={{ borderColor: "#e0533d", background: "#fff7f5" }}><p className="font-semibold" style={{ color: C.ink }}>{t}</p><p className="text-sm" style={{ color: C.mute }}>{d}</p></li>)}
      </ul>
    </Topic>

    {/* ---------- Personas ---------- */}
    <Topic id="resource-personas" title="Behind the Sharks: personas and published cases" note="Why four viewpoints exist and what grounds each one. Open a Shark for its sources.">
      <p className="text-sm text-mist">{SHARK_DISCLAIMER}</p>
      {TANK_SHARKS.map((shark) => {
        const persona = personas.find((p) => p.id === shark.id)!;
        const cases = book.cases.filter((c) => c.shark === shark.id);
        const rules = book.rules.filter((r) => r.shark === shark.id);
        return <More key={shark.id} title={`${shark.name} · ${shark.role} · ${rules.length} case rules, ${cases.length} published cases`}>
          <p><strong className="text-foam">Voice:</strong> {persona.voice}</p>
          <p><strong className="text-foam">Inspired by the public record of:</strong> {shark.modelled_on.join(" and ")}. The cartoon’s voice and rules are this project’s own.</p>
          <ul className="list-disc space-y-2 pl-5">{[...persona.expertise, ...persona.pet_hates].map((item) => <li key={item.id}><strong>{item.label}.</strong> {item.detail} <Ref href={item.source}>Reference</Ref></li>)}</ul>
          <Table headings={["Lens / effect", "Rule", "Supporting cases"]} rows={rules.map((r) => [
            `${r.lens}: ${r.effect > 0 ? "+" : ""}${r.effect}`, r.rule,
            <span key={r.id}>{r.cases.map((id, i) => { const c = book.cases.find((x) => x.id === id); return c ? <span key={id}>{i > 0 && "; "}<Ref href={c.source}>{c.product}</Ref></span> : id; })}</span>,
          ])} />
          <ul className="divide-y divide-line">{cases.map((c) => <li key={c.id} className="space-y-1 py-3"><p className="font-medium text-foam">{c.product} · {c.year} · {c.decision.replaceAll("_", " ")}</p><p>{c.reason}</p><p><Ref href={c.source}>Case source</Ref>{c.also_source && <> · <Ref href={c.also_source}>Additional source</Ref></>}</p></li>)}</ul>
        </More>;
      })}
      <p className="text-sm text-mist">For each run, the five cases most like the ideas being judged are added to each Shark’s prompt (2 points per shared tag, 3 per matching rule, up to 3 for shared words). <Ref href={source("config/tank/shark-cases.json")}>Case book</Ref> · <Ref href={source("src/lib/tank/sharkCases.ts")}>Retrieval logic</Ref></p>
    </Topic>

    {/* ---------- Products ---------- */}
    <Topic id="resource-products" title="Products fed to the idea generator" note={`${REFERENCE_GROUPS.reduce((n, g) => n + g.products.length, 0)} real AI gadgets set the quality bar for every idea. They are not the novelty yardstick (Figure 5).`}>
      <div className="grid gap-3 md:grid-cols-3">
        {[["Quality bar", "Ten products open the ideas prompt as the standard to meet, not answers to copy."], ["Fixed form and signal", "Code hands each idea a familiar form and a main sensing signal."], ["14-point product test", "One job, familiar form, AI is the point, named signal, real rival, price, buyer, not a curiosity, unlike the plain chat, uses the given form and signal, not the default, a new move, resolves its contradiction (TRIZ), new where its innovation type says."]].map(([t, d]) => <div key={t} className="rounded-lg p-4" style={{ background: C.soft }}><p className="font-semibold" style={{ color: C.ink }}>{t}</p><p className="text-sm" style={{ color: C.mute }}>{d}</p></div>)}
      </div>
      <More title="Sources and the full product list">
        <Table headings={["Source", "Type", "What was taken"]} rows={REFERENCE_SOURCES.map((x) => [
          <span key={x.title}>{x.url ? <Ref href={x.url}>{x.title}</Ref> : <span className="text-foam">{x.title}</span>}<span className="block text-xs text-mist">{x.by}{x.published ? ` · published ${x.published}` : ""}</span></span>,
          x.kind, <span key={`${x.title}-n`}>{x.used ? "" : <strong className="text-foam">Not used. </strong>}{x.note}</span>,
        ])} />
        <ol className="list-decimal space-y-1 pl-6">{REFERENCE_PATTERN.map((p) => <li key={p}>{p}</li>)}</ol>
        {REFERENCE_GROUPS.map((g) => <div key={g.title} className="space-y-2"><h3 className="font-semibold text-foam">{g.title} ({g.products.length})</h3>
          <Table headings={["Product", "Form", "Job", "Twist"]} rows={g.products.map((p) => [<span key={p.name}><span className="text-foam">{p.name}</span>{p.in_prompt && <span className="ml-2 rounded border border-line px-1.5 py-0.5 text-xs text-mist">in prompt</span>}</span>, p.form || "—", p.job || "—", p.twist || "—"])} /></div>)}
        <p><Ref href={source("docs/reference-products.md")}>Team notes</Ref> · <Ref href={source("prompts/tank_area_ideas.v1.7.md")}>The ideas prompt</Ref> · <Ref href={source("vendor/antialgorithm/README.md")}>The antialgorithm method (MIT)</Ref> · <Ref href={source("config/tank/product-axes.ts")}>Forms and signals</Ref></p>
      </More>
    </Topic>

    {/* ---------- References ---------- */}
    <Topic id="resource-sources" title="Reference library" note="Frameworks, model documentation and the implementation.">
      <ul className="grid gap-2 text-sm md:grid-cols-2">
        <li><Ref href="https://www.designcouncil.org.uk/resources/the-double-diamond/">Design Council: Double Diamond</Ref>: the process behind the six screens.</li>
        <li><Ref href="https://designthinking.ideo.com/">IDEO: design thinking</Ref>: desirability, feasibility, viability.</li>
        <li><Ref href="https://huggingface.co/BAAI/bge-small-en-v1.5">BGE embedding model card</Ref> · <Ref href="https://arxiv.org/abs/2309.07597">Xiao et al., C-Pack (2023)</Ref></li>
        <li><Ref href="https://platform.claude.com/docs/en/home">Anthropic</Ref> · <Ref href="https://platform.openai.com/docs/overview">OpenAI</Ref> · <Ref href="https://docs.z.ai/guides/overview/quick-start">Z.ai</Ref> · <Ref href="https://platform.kimi.ai/docs/get-your-api-key">Moonshot</Ref> · <Ref href="https://huggingface.co/docs/inference-providers/index">Hugging Face Inference Providers</Ref></li>
        <li><Ref href="https://github.com/mankidev/antialgorithm">mankidev/antialgorithm</Ref> (MIT): the method our idea prompt uses to move off the default answer.</li>
        <li><Ref href="https://en.wikipedia.org/wiki/TRIZ">TRIZ</Ref> (Altshuller): the 40 inventive principles our idea prompt uses to resolve contradictions.</li>
        <li><Ref href="https://github.com/qdrant/fastembed">FastEmbed</Ref> · <Ref href="https://github.com/elalish/manifold">Manifold</Ref>: embedding runtime and geometry engine.</li>
        <li>Prototype design dimensions adapted from the MGMT6114 course material.</li>
      </ul>
      <More title={`Product reference catalogue · ${SHELF.length} entries with sources`}>
        <p>The project’s recorded references and check dates, not a live web search. Prices and availability may have changed.</p>
        <ul className="grid gap-x-8 sm:grid-cols-2">{SHELF.map((p) => <li key={p.id} className="border-t border-line py-3"><p className="font-semibold text-foam">{p.name}</p><p className="text-sm text-mist">{p.maker} · {p.status.replaceAll("_", " ")} · checked {p.checked_on}</p><p className="mt-1">{p.what_it_does}</p><ul className="mt-1 list-disc pl-5">{p.sources.map((x, i) => <li key={`${x.url}-${i}`}><Ref href={x.url}>{x.label}</Ref></li>)}</ul></li>)}</ul>
        <p>Shark case book researched {book.meta.researched}, version {book.meta.version}. <Ref href={`${REPO}/tree/main/tests`}>Tests</Ref> · <Ref href={REPO}>Repository</Ref></p>
      </More>
    </Topic>
  </article>;
}
