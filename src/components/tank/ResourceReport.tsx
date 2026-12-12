import "server-only";
import type { ReactNode } from "react";
import { TANK_SHARKS, SHARK_DISCLAIMER } from "../../../config/tank/sharks";
import { SHELF } from "../../../config/tank/shelf";
import { REFERENCE_GROUPS, REFERENCE_PATTERN, REFERENCE_SOURCES } from "../../../config/tank/referenceProducts";
import { LENS_FRAMEWORKS, ANCHOR_BANDS } from "../../../config/tank/frameworks";
import { OPEN_MODELS, TEMPERATURE } from "../../../config/tank/openModels";
import { allPersonas } from "@/lib/tank/sharks";
import { loadCaseBook } from "@/lib/tank/sharkCases";
import { DESIGN_DIMENSIONS } from "@/lib/tank/designReview";


const REPO = "https://github.com/KeziahVickraman-MBAI/synthetic_sharktank";
const source = (path: string) => `${REPO}/blob/main/${path}`;
function Ref({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="dt-link break-words">{children}<span className="sr-only"> (opens in a new tab)</span></a>;
}
function Topic({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return <section id={id} className="report-topic scroll-mt-8 border-t border-line pt-10">
    <header className="mb-6"><h2 className="text-2xl font-semibold tracking-tight text-foam">{title}</h2><p className="mt-2 text-sm text-mist">{note}</p></header>
    <div className="space-y-5 text-[15px] leading-relaxed text-mist-hi">{children}</div>
  </section>;
}
function Formula({ children }: { children: ReactNode }) {
  return <p className="overflow-x-auto rounded-lg border border-line bg-navy px-4 py-3 font-mono text-sm text-foam">{children}</p>;
}
function Table({ headings, rows }: { headings: string[]; rows: ReactNode[][] }) {
  return <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[540px] border-collapse text-left text-sm">
    <thead className="bg-ocean text-foam"><tr>{headings.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={i} className="border-t border-line">{row.map((cell, j) => <td key={j} className="px-4 py-3 align-top">{cell}</td>)}</tr>)}</tbody>
  </table></div>;
}

export default function ResourceReport() {
  const book = loadCaseBook();
  const personas = allPersonas();
  return <article className="space-y-12">
        <p className="max-w-3xl py-5 text-[15px] leading-relaxed text-mist-hi">This project uses pretrained models. It does not train or fine-tune their weights. Here, “model training” means the prompts, reference material, persona instructions and evaluation rules used to guide them. The calculations below describe this application, not an independently validated measure of creativity or business success.</p>

        <Topic id="resource-metrics" title="1. Novelty, practicality and the direct AI chat" note="The two axes of the Ideas chart, their formulas, how a direct AI chat is placed on the same chart, and the limits of each.">
          <Table headings={["Measure", "Meaning", "How to read it"]} rows={[
            ["Novelty · 0–100 (across)", "Distance from what AI suggests when simply asked, in this run.", "20 = as far out as a typical obvious answer; 60 = twice that; 100 = three times or further."],
            ["Practicality · 0–100 (up)", "How plausibly the idea can be delivered within the brief’s budget, size and build limits.", "An AI estimate on the Ideas page; replaced by the Sharks’ viability and feasibility once a kept idea is judged."],
            ["Your ideas vs a direct AI chat", "Mean novelty of your ideas beside the mean novelty of Claude’s or GPT’s answers to the same question.", "Both are measured against the same yardstick, so the gap in points is a like-for-like comparison within one run."],
            ["Design scores · 1–10", "A review of the physical design and its measured geometry.", "Shown separately from novelty and the Sharks’ business assessment."],
            ["Shark total · 0–30", "Average desirability, viability and feasibility, less the Contrarian penalty.", "A simulated judgement for deciding what to test next."],
          ]} />

          <h3 className="font-semibold text-foam">The yardstick: what AI suggests when simply asked</h3>
          <p>Novelty needs something to be novel against. In this app that is the set of answers a model gives when asked plainly, with no what-if card, persona, analogy, fixed form or signal:</p>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong className="text-foam">The obvious answer for each industry.</strong> One plainly asked idea per industry on the board, written by one of the connected models in turn. These are the grey dots labelled “What any AI suggests”.</li>
            <li><strong className="text-foam">The plain chat answer.</strong> In a live run the brief is also put to Claude as a plain question, exactly as someone would type it into a chat window. Its 3 to 5 answers join the yardstick: they set its centre and radius, but are not drawn as points of their own.</li>
          </ul>
          <p>The yardstick is not “ideas the models agree on”. It is the average of these answers in meaning, so it moves with the brief, the industries on the board and the models that answered.</p>

          <h3 className="font-semibold text-foam">Novelty: distance from that yardstick</h3>
          <p>The name, pitch, description and form of every idea and answer are turned into 384 numbers (an embedding) by the BAAI/bge-small-en-v1.5 model, then scaled to unit length. Texts that mean similar things get similar numbers. The centre is the mean of the yardstick answers’ vectors; the radius R is their mean cosine distance from that centre.</p>
          <Formula>cosine distance(a, b) = 1 − dot(a, b) / (‖a‖ × ‖b‖)</Formula>
          <Formula>novelty = clamp(round(100 × (distance / R − 0.5) / 2.5), 0, 100)</Formula>
          <p>Example: R = 0.10 and an idea at distance 0.20 scores 60. An idea at exactly the radius scores 20. That 20 is built into the formula, not a measurement: individual obvious answers score above or below it. The scores are relative units for comparing ideas within one run, not “60% original”, and not comparable across runs with different briefs. When R is effectively zero the code returns 0 at the centre and 100 elsewhere; that is a degenerate comparison, not strong evidence of novelty. Without a yardstick, novelty is not calculated.</p>
          <p>If the embedding service cannot be reached, the app falls back to a word-matching measure (shared words and word pairs, 512 numbers) and labels it “lexical (fallback)”. It notices shared wording, not shared meaning, so its scores should not be compared with semantic ones.</p>

          <h3 className="font-semibold text-foam">Practicality: AI estimate → Shark score</h3>
          <Table headings={["Stage", "Calculation", "Meaning"]} rows={[
            ["Ideas · AI estimate", "One short batch model call scores each idea 0–100 against the brief’s budget, size and build limits (0 = cannot meet them; 50 = plausible after resolving major assumptions; 100 = straightforward with known parts). Novelty and similarity to real products are deliberately left out. Sample mode uses hand-written estimates.", "A plausibility judgement, not measured engineering performance. A changed brief makes an estimate stale. Missing estimates stay visible and can be retried."],
            ["After judging · Shark score", "(average viability + average feasibility) / 2 × 10, rounded to the nearest integer.", "Only currently kept ideas with a current panel verdict move. An arrow on the chart and the run log keep the original estimate and the point change."],
            ["Matrix guides", "Novelty ≥ 50 and practicality ≥ 50: Build this. High novelty / low practicality: Moonshot: worth showcasing. Low novelty / high practicality: Safe bet. Both low: Skip.", "The thresholds are editorial guides, not validated pass marks. Moonshots are never removed automatically and are included in the project report."],
          ]} />

          <h3 className="font-semibold text-foam">Your ideas against a direct AI chat</h3>
          <p>“Compare with AI chat” sends a question (by default the brief, phrased as a plain question) unchanged to Claude or GPT, the way it would go in a chat window, and asks for 3 to 5 product ideas. The button beside each model shows the exact model that answers.</p>
          <ol className="list-decimal space-y-2 pl-6">
            <li><strong className="text-foam">Novelty.</strong> Each answer is embedded by the same engine and scored with the same centre, radius and formula as your ideas, so a chat answer and an idea at the same novelty are equally far from the obvious.</li>
            <li><strong className="text-foam">Practicality.</strong> The answers are scored in the same batch call, by the same model and prompt, as your ideas, so both sit on one practicality axis. A chat answer has no dimensions or materials, so it is judged from its text alone.</li>
            <li><strong className="text-foam">The chart.</strong> Answers appear as purple diamonds. “See where this places on the map” jumps to the chart and picks that run out (larger, pulsing, named). The ideas you keep are picked out the same way in blue.</li>
            <li><strong className="text-foam">The summary.</strong> Above the chart: the mean novelty of your ideas and of each chat model’s answers. It states the gap when your ideas are 10 or more points further out, says “about as far” within 10 points either way, and says so plainly when the chat’s answers are further out.</li>
          </ol>
          <Formula>gap = mean novelty(your ideas) − mean novelty(direct AI chat answers on the chart)</Formula>
          <p>Read the gap with three limits in mind. First, the idea prompt is shown the plain chat answers as off-limits and must differ from each in at least two of form, signal and moment of use, so part of the gap is designed in: it shows that the method does what it was built to do, not that it was tested blind. Second, a run holds a handful of answers, so a few points either way is noise. Third, a chat run is only drawn while the yardstick it was measured against is unchanged; after new obvious answers arrive, ask again to place it.</p>

          <Table headings={["Other metric", "Calculation / interpretation"]} rows={[
            ["Chart marks", "Blue dots: your ideas. Grey dots: the obvious answers. Purple diamonds: direct AI chat answers. Pulsing and named: the ideas you kept, and a chat run you chose to see. Hollow dot → arrow: AI estimate moving to the Shark score."],
            ["Diversity", "Mean cosine distance across every pair of ideas in a set; 0 for fewer than two ideas."],
            ["Diversity uplift", "Your ideas’ diversity ÷ the obvious answers’ diversity, rounded to two decimals; null if either set has fewer than two ideas or the obvious answers’ diversity is effectively zero."],
            ["Set averages", "Mean distance from the yardstick’s centre (four decimals) and mean novelty index (nearest integer), alongside the number of ideas in each set."],
            ["Model agreement", "Nearest-other-model distance is the smallest distance to an idea from another model. Centre gaps compare model-specific centroids; smaller means more similar. These are not confidence scores."],
            ["Rarity", "Mean distance to the three nearest neighbours among all ideas (or fewer if necessary). Rank 1 is the most distant; ties use distance from the centre, then input order."],
          ]} />
          <p>Product references do not enter either axis. Named products and source links are evidence for the recorded product description; suggested similarity to an idea is an assumption, not proof of a nearest match or a market gap. A high novelty score can reflect unusual wording. It does not establish patent novelty, market demand, technical feasibility or the absence of competitors. Scores change when the yardstick, the text or the embedding engine changes.</p>
          <p><Ref href={source("src/lib/tank/novelty.ts")}>Novelty calculations</Ref> · <Ref href={source("src/lib/tank/noveltyServer.ts")}>Yardstick and embedding</Ref> · <Ref href={source("src/lib/tank/practicality.ts")}>Practicality and the chat comparison</Ref> · <Ref href={source("prompts/tank_practicality.v1.0.md")}>Practicality prompt</Ref> · <Ref href={source("src/lib/tank/askServer.ts")}>Direct-chat measurement</Ref></p>
        </Topic>

        <Topic id="resource-shark-scores" title="2. Shark scores, ranking and disagreement" note="The three scoring lenses, anchors, penalty and tie-break rules.">
          <p>Each Shark scores every option on all three lenses, using whole numbers from 1 to 10 and a reason for each. Their specialisms change what they attend to; they do not give their home lens extra arithmetic weight. The shortlist can include a baseline control, selected as the most typical baseline idea. Judges receive numbered idea content without the generating model’s identity.</p>
          {LENS_FRAMEWORKS.map((lens) => <div key={lens.id} className="space-y-3"><h3 className="font-semibold text-foam">{lens.label}: {lens.gloss}</h3><Table headings={["Score", "Anchor given to the judges"]} rows={ANCHOR_BANDS.map((band) => [band.range, lens.anchors[band.id]])} /></div>)}
          <Formula>lens average = round to 1 decimal(mean of the available Shark scores on that lens))</Formula>
          <Formula>subtotal = round to 1 decimal(desirability average + viability average + feasibility average)</Formula>
          <Formula>total = max(0, round to 1 decimal(subtotal − Snarks’ generic penalty))</Formula>
          <p>Only Snarks can subtract a generic penalty, from 0 to 10. A live reply giving zero penalty to an idea with measured novelty at or below 35 fails validation and is asked to reconsider. This is a project rule; the penalty is not a calibrated probability. A typical sample baseline at novelty 20 receives a penalty of 9 under the sample formula.</p>
          <Formula>sample generic penalty = clamp(round((70 − novelty) / 5.5), 0, 10)</Formula>
          <p>Rank by total descending, then lower penalty, then fewer “out” votes, then original option order. A disagreement is a gap of at least 3 points between Sharks on one lens. “In” and “out” are simulated positions, not funding offers. Live stances come from model replies; sample stances use the case-rule logic.</p>
          <p>Sample scoring starts at Parks (6, 6, 6), Bucks (5, 6, 6), Sparks (5, 6, 6), and Snarks (5, 6, 7), in desirability/viability/feasibility order. Applicable case-rule effects are added and clamped to 1–10. On a home lens, scores at least 7 gain 1; scores at most 5 lose 1; 6 stays 6, again clamped. Snarks’ sample feasibility is 9 for novelty at or below 30. Sample rejudging uses the previous round and scripted gains for applied feedback; it is not fresh independent evidence.</p>
          <p>Live replies are schema-checked and must include concrete reasons, a verdict, a question and an improvement suggestion. Failed or timed-out judging may use labelled sample verdicts. The numerical ranking is computed in code; the written recommendation explains it.</p>
          <p><Ref href={source("src/lib/tank/panel.ts")}>Ranking and validation</Ref> · <Ref href={source("src/lib/tank/demo/panel.ts")}>Full sample scoring and stance rules</Ref> · <Ref href={source("config/tank/frameworks.ts")}>Scoring anchors</Ref></p>
        </Topic>

        <Topic id="resource-design" title="3. Prototype scores and print checks" note="Model judgement versus measured geometry, including sample-score formulas.">
          <p>Live design reviews receive the idea, shape program, dimensions, part descriptions and engine measurements. The model returns six integer scores from 1 to 10, with reasons. These are model judgements—not user-test results and not a fixed numerical formula. Reviews are tied to the built model’s hash so changes can make a previous review stale.</p>
          <Table headings={["Dimension", "Question", "Presentation"]} rows={DESIGN_DIMENSIONS.map((d) => [d.label, d.question, d.parent ? `Supporting dimension under ${d.parent}` : "Headline score"])} />
          <section className="rounded-lg border border-line p-4"><h3 className="font-medium text-foam">Exact sample-design formulas</h3>
            <div className="mt-4 space-y-3">
              <p>Every result below is rounded to the nearest integer and clamped to 1–10 (C). B and S are the largest and smallest bounding-box dimensions in mm; P is part count; G is estimated grams; O is overhang percentage. Stability = bed footprint / max(1, length × width). “Handheld” means B ≤ 140 and G ≤ 350. Controls, grips, sensing parts and finishes are detected from part names; “soft” means a rounded additive part or a cylinder, sphere or torus. Each condition contributes its stated value only when true.</p>
              <Table headings={["Score", "Sample formula before rounding and clamping"]} rows={[
                ["Usability U", "4 + 1(control) + 1(grip) + 1(handheld) + 1(stability ≥ 0.5) − 1(B > 200) − 1(S < 6 and not handheld)"],
                ["Functionality F", "3 + min(3, 0.75 × (sensing-part count + control count)) + 0.5(printable) + 0.5(P ≥ 6)"],
                ["Form M", "3 + 1.5(printable) + 0.5(one component) + 1(O ≤ 15) + 0.5(O ≤ 5) + 1(4 ≤ P ≤ 12) + 0.5(stability ≥ 0.5) − 1(not watertight)"],
                ["Practicality", "(C(F) + C(M)) / 2 − 1(no sensing parts) − 1(does not fit bed)"],
                ["Aesthetics A", "4 + min(2, 0.75 × distinct finish count) + 1(soft) + 0.5(1.4 ≤ B / max(1, S) ≤ 12) − 1(P < 3)"],
                ["Feel", "(C(U) + C(A)) / 2 − 1(not soft) + 0.5(grip) − 1(G outside 30–400)"],
              ]} />
              <p>These heuristics illustrate the course dimensions. A named sensor in a shape does not prove functional electronics, and a rounded shape does not prove comfort. <Ref href={source("src/lib/tank/designReview.ts")}>Full formulas, name-matching rules and review schema</Ref>.</p>
            </div>
          </section>
          <Table headings={["Engine metric", "Calculation / rule"]} rows={[
            ["Printable", "Watertight mesh, exactly one connected solid, positive volume, fits a 220 × 220 × 250 mm bed, and at least 60 mm² of flat bed contact. All conditions must pass."],
            ["Bed contact", "Area of downward-facing faces whose vertices lie within 0.01 mm of the print bed."],
            ["Volume and weight", "Solid volume in mm³ ÷ 1,000 = cm³. Estimated PLA weight = cm³ × 1.24 × 0.35, assuming shells plus roughly 20% infill."],
            ["Overhang", "Share of total mesh surface area facing more than 45° downward, excluding bed-contact faces. Above 15% warns that supports may be needed."],
            ["Other warnings", "Parameters named wall/thick below 1.2 mm and height above 4 × √(bed footprint) trigger warnings. Warnings are separate from the printable pass/fail rule."],
          ]} />
          <p>The mesh checks describe a printable form, not manufacturing certification, electrical safety or proof the proposed AI device works. <Ref href={source("backend/app/report.py")}>Print-report calculations</Ref>.</p>
        </Topic>

        <Topic id="resource-models" title="4. Model choice and what “training” means" note="Generation, judging, embeddings, sample mode and reproducibility.">
          <p>Every connected model (Claude, GLM and Kimi) writes ideas in every live run. For each industry on the board, three ideas are shared out across the models, so with all three connected each writes one idea per industry; each idea is given its own distant analogy, familiar form and main signal, picked in code. The industry’s one obvious answer goes to the models in turn. In a live run Claude also answers the plain chat question that joins the novelty yardstick. If GLM or Kimi has not answered after 18 seconds, the same job is also sent to Claude and the first good answer is used and credited to the model that wrote it, so Claude can write more than a third of a board. A failed job is logged and left empty; it is never filled with scripted ideas. Different models provide alternative suggestions; this is not an ensemble vote or a controlled benchmark proving one vendor is better.</p>
          <Table headings={["Model / service", "Role in this app", "What the choice means"]} rows={[
            ["Claude · Anthropic", "Idea generation and supported helper/judging tasks; also direct AI chat.", "A configured pretrained Claude model. Choosing it changes the generator or judge, not the scoring formulas."],
            ...OPEN_MODELS.map((m) => [`${m.label} · ${m.vendor}`, `Separate generation lane through the Hugging Face router; also supported for judging. Repository default: ${m.fallback}.`, "Model identifiers can be overridden by deployment configuration; the served model recorded in the run log is authoritative."]),
            ["GPT · OpenAI", "Direct AI-chat comparison.", "An additional comparison option, not a fourth main idea-generation lane. Availability depends on the connection configured for this deployment."],
            ["BAAI/bge-small-en-v1.5", "Semantic embeddings used for distance calculations.", "Converts text into vectors; it does not generate the ideas or decide the Shark verdicts."],
          ]} />
          <p>GLM and Kimi use temperature {TEMPERATURE.ideas} for idea-generation stages and {TEMPERATURE.sharks} for panel stages. These settings encourage exploration versus steadier judging; they do not guarantee diversity or repeatability. They are not universal settings for Claude or GPT: Claude keeps its default temperature. Jobs a person waits for on screen (ideas, practicality estimates and the Sharks) ask every model for a quick answer: Claude at low effort, and GLM and Kimi with their thinking pass switched off. The model chosen to judge is distinct from a Shark persona: one model can play all four roles, so four Sharks are not four independent models.</p>
          <ol className="list-decimal space-y-2 pl-6">
            <li><strong className="text-foam">Pretraining:</strong> performed by each model’s provider, outside this project.</li>
            <li><strong className="text-foam">Prompting:</strong> versioned instructions combine the brief, task, required output schema and selected creative constraints.</li>
            <li><strong className="text-foam">Reference retrieval:</strong> Shark profiles and relevant published cases are inserted into the prompt at inference time. No weight update happens.</li>
            <li><strong className="text-foam">Evaluation:</strong> generated replies are checked; distances, totals, ranking and geometry checks are calculated by application code.</li>
          </ol>
          <p>Sample mode uses scripted ideas, chat answers, practicality estimates and verdicts. Novelty prefers semantic embeddings, can reuse still-valid stored vectors, and otherwise uses a labelled 512-dimensional lexical fallback. Scores from different engines should not be treated as directly interchangeable.</p>
          <p>For an audit, retain the session export and run log: model served, prompt versions, mode, timestamps, idea versions, embedding engine, any sample fallback and the reference data matter. Prompt versions can be pinned; otherwise the latest version for that prompt is selected. Repeating a live run can produce different results.</p>
          <p><Ref href={source("src/lib/tank/llm.ts")}>Model routing and defaults</Ref> · <Ref href={source("config/tank/openModels.ts")}>Open-model settings</Ref> · <Ref href={`${REPO}/tree/main/prompts`}>All versioned prompts</Ref> · <Ref href={source("src/lib/prompts.ts")}>Prompt selection</Ref> · <Ref href={source("src/lib/tank/noveltyServer.ts")}>Novelty fallback</Ref></p>
        </Topic>

        <Topic id="resource-personas" title="5. Shark roles, personas and rationale" note="Why four viewpoints exist, and exactly what grounds their behaviour.">
          <p>Roles specify what to examine; personas specify how the judge questions and explains it. They are intended to expose different trade-offs instead of repeating one agreeable answer. They cannot remove model bias or turn simulations into independent experts. Every Shark still scores all three lenses.</p>
          <p>{SHARK_DISCLAIMER}</p>
          {TANK_SHARKS.map((shark) => {
            const persona = personas.find((p) => p.id === shark.id)!;
            const cases = book.cases.filter((c) => c.shark === shark.id);
            const rules = book.rules.filter((r) => r.shark === shark.id);
            return <section key={shark.id} className="rounded-lg border border-line p-4">
              <h3 className="font-semibold text-foam">{shark.name} · {shark.role}</h3>
              <div className="mt-4 space-y-4">
                <p>{shark.intro} Home lens: {shark.home.join(", ")}. This adds {shark.id === "parks" ? "a retail buyer’s view of demand and everyday usefulness" : shark.id === "bucks" ? "a check on economics, costs and return on investment" : shark.id === "sparks" ? "a distinct brand, audience and communication perspective alongside retail demand" : "a deliberate challenge to generic ideas and unsupported technology claims"}.</p>
                <p><strong className="text-foam">Persona voice:</strong> {persona.voice}</p>
                <p><strong className="text-foam">Public-record inspiration:</strong> {shark.modelled_on.join(" and ")}. The cartoon’s voice, rules and interpretations belong to this project.</p>
                <ul className="list-disc space-y-2 pl-5">{[...persona.expertise, ...persona.pet_hates].map((item) => <li key={item.id}><strong>{item.label}.</strong> {item.detail} <Ref href={item.source}>Reference</Ref></li>)}</ul>
                {persona.styles.map((style) => <p key={style.id}><strong>{style.label}.</strong> {style.decides_by} <Ref href={style.source}>Reference</Ref></p>)}
                <section><h3 className="py-2 font-medium text-foam">Case-derived scoring rules ({rules.length})</h3><Table headings={["Lens / effect", "Project rule", "Supporting cases"]} rows={rules.map((r) => [
                  `${r.lens}: ${r.effect > 0 ? "+" : ""}${r.effect}`, r.rule,
                  <span key={r.id}>{r.cases.map((id, i) => { const c = book.cases.find((x) => x.id === id); return c ? <span key={id}>{i > 0 && "; "}<Ref href={c.source}>{c.product}</Ref></span> : id; })}</span>,
                ])} /></section>
                <section><h3 className="py-2 font-medium text-foam">Published case references ({cases.length})</h3><ul className="divide-y divide-line">{cases.map((c) => <li key={c.id} className="space-y-1 py-3"><p className="font-medium text-foam">{c.product} · {c.year} · {c.decision.replaceAll("_", " ")}</p><p>{c.reason}</p><p><Ref href={c.source}>Case source</Ref>{c.also_source && <> · <Ref href={c.also_source}>Additional source</Ref></>}</p></li>)}</ul></section>
                <section><h3 className="py-2 font-medium text-foam">Additional persona deal references</h3><ul className="list-disc space-y-2 pl-5">{persona.deals.map((d) => <li key={d.id}><Ref href={d.source}>{d.label}</Ref>{d.also_source && <> · <Ref href={d.also_source}>Additional source</Ref></>}</li>)}</ul></section>
              </div>
            </section>;
          })}
          <p>The case retrieval score sums, over the ideas being judged: 2 per shared tag, 3 per applicable rule citing the case, and up to 3 points for shared meaningful words. The top five cases per Shark are included by default; ties follow case-book order. This retrieval score selects context—it is not the idea’s score.</p>
          <p>The optional wild-card personas in Explore serve a different purpose: they introduce an unfamiliar perspective before generation. They do not judge or directly add points. <Ref href={source("config/tank/personas.ts")}>Wild-card persona deck</Ref> · <Ref href={source("config/tank/rulebreak-cards.ts")}>What-if deck</Ref> · <Ref href={source("config/tank/analogy-domains.ts")}>Distant analogy domains</Ref>.</p>
          <p><Ref href={source("config/tank/shark-graph.json")}>Complete persona graph</Ref> · <Ref href={source("config/tank/shark-cases.json")}>Complete case book, rules and question patterns</Ref> · <Ref href={source("src/lib/tank/sharkCases.ts")}>Retrieval logic</Ref></p>
        </Topic>

        <Topic id="resource-products" title="6. Products fed to the idea generator" note="The real AI gadgets the Ideas stage learns from, and the videos and platforms they came from.">
          <p>Before the Ideas stage was built, the team collected real AI gadgets that people can buy today, so that every generated idea reads like a product on a shelf rather than a concept. The {REFERENCE_GROUPS.reduce((n, g) => n + g.products.length, 0)} entries below were summarised by the team from the sources listed first. They guide the ideas prompt; the source catalogue in section 7 provides additional product references, separate from scores.</p>
          <h3 className="font-semibold text-foam">Where the products came from</h3>
          <Table headings={["Source", "Type", "What was taken"]} rows={REFERENCE_SOURCES.map((s) => [
            <span key={s.title}>{s.url ? <Ref href={s.url}>{s.title}</Ref> : <span className="text-foam">{s.title}</span>}<span className="block text-xs text-mist">{s.by}{s.published ? ` · published ${s.published}` : ""}</span></span>,
            s.kind,
            <span key={`${s.title}-note`}>{s.used ? "" : <strong className="text-foam">Not used. </strong>}{s.note}</span>,
          ])} />
          <p>Video links were checked on 12 December 2026: the title and channel match, and each video&apos;s page names products in the set below. The team did not record which product came from which source.</p>
          <h3 className="font-semibold text-foam">How the products reach the model</h3>
          <ol className="list-decimal space-y-2 pl-6">
            <li>The ideas prompt opens with ten of these products (marked <strong className="text-foam">in prompt</strong> below) as the quality bar: the standard each idea must meet, not answers to copy.</li>
            <li>Each idea is handed a familiar form and a main signal chosen in code, never by the model, so the board does not settle on the clip-on recorder or speaker a plain chat suggests.</li>
            <li>It lists what a plain chat already answered for this brief as off-limits, makes the model name 3 obvious products and forbids them, then checks every idea against a 10-point product test: one job, familiar form, the AI is the point, a named signal, a real rival, a price, a buyer, not a curiosity, different from every off-limits answer in at least two of form, signal and moment of use, and built on the given form and signal.</li>
          </ol>
          <h3 className="font-semibold text-foam">The pattern taken from every entry</h3>
          <ol className="list-decimal space-y-1 pl-6">{REFERENCE_PATTERN.map((p) => <li key={p}>{p}</li>)}</ol>
          {REFERENCE_GROUPS.map((g) => <div key={g.title} className="space-y-3">
            <h3 className="font-semibold text-foam">{g.title} ({g.products.length})</h3>
            <Table headings={["Product", "Form", "Job", "Twist"]} rows={g.products.map((p) => [
              <span key={p.name}><span className="text-foam">{p.name}</span>{p.in_prompt && <span className="ml-2 rounded border border-line px-1.5 py-0.5 text-xs text-mist">in prompt</span>}</span>,
              p.form || "—", p.job || "—", p.twist || "—",
            ])} />
          </div>)}
          <p>Products are as the team recorded them; names, prices and availability can change, and some are concept-stage. <Ref href={source("docs/reference-products.md")}>The team&apos;s notes</Ref> · <Ref href={source("config/tank/referenceProducts.ts")}>The same list as data</Ref> · <Ref href={source("prompts/tank_area_ideas.v1.4.md")}>The ideas prompt that uses it</Ref> · <Ref href={source("config/tank/product-axes.ts")}>The forms and signals handed to each idea</Ref></p>
        </Topic>

        <Topic id="resource-sources" title="7. Reference library and resources" note="Frameworks, model documentation, every product source and the implementation.">
          <ul className="list-disc space-y-3 pl-5">
            <li><Ref href="https://www.designcouncil.org.uk/resources/the-double-diamond/">Design Council: Double Diamond</Ref> — the process framework. Brief frames the problem; Explore and Ideas open up alternatives; Prototype, Sharks and Plan narrow and test them.</li>
            <li><Ref href="https://designthinking.ideo.com/">IDEO: design thinking</Ref> — desirability, feasibility and viability. The project’s 1–10 anchors and score arithmetic are its own operationalisation. Also referenced in the configuration: Tim Brown, <em>Change by Design</em> (2009).</li>
            <li><Ref href="https://huggingface.co/BAAI/bge-small-en-v1.5">BGE embedding model card</Ref> — the semantic representation used by the measurement service.</li>
            <li><Ref href="https://huggingface.co/docs/inference-providers/index">Hugging Face Inference Providers</Ref> — model serving and routing documentation. <Ref href={source("config/tank/openModels.ts")}>The project’s configured model IDs</Ref> may differ from providers’ current offerings.</li>
            <li><Ref href="https://platform.claude.com/docs/en/home">Anthropic documentation</Ref> · <Ref href="https://platform.openai.com/docs/overview">OpenAI documentation</Ref> · <Ref href="https://docs.z.ai/guides/overview/quick-start">Z.ai documentation</Ref> · <Ref href="https://platform.kimi.ai/docs/get-your-api-key">Moonshot documentation</Ref>.</li>
            <li><Ref href="https://arxiv.org/abs/2309.07597">Xiao et al., C-Pack (2023)</Ref> — embedding research. <Ref href="https://github.com/qdrant/fastembed">FastEmbed</Ref> — the embedding runtime. <Ref href="https://github.com/elalish/manifold">Manifold</Ref> — the prototype geometry engine.</li>
            <li><Ref href="https://huggingface.co/zai-org">Z.ai model catalogue</Ref> · <Ref href="https://huggingface.co/moonshotai">Moonshot model catalogue</Ref> — model cards and releases.</li>
            <li>Prototype design dimensions are adapted from the MGMT6114 course material. The definitions are reproduced in the design-score section above; no public course-slide URL is supplied in this repository.</li>
          </ul>
          <section className="rounded-lg border border-line p-4"><h3 className="font-medium text-foam">Product reference catalogue · {SHELF.length} entries, with every recorded source</h3>
            <p className="mt-3">These are the project’s recorded references and check dates, not a live web search. Some products are withdrawn; prices and availability may have changed. A source link supports the recorded product description, not a claim that the catalogue covers the whole market.</p>
            <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">{SHELF.map((p) => <li key={p.id} className="border-t border-line py-4"><p className="font-semibold text-foam">{p.name}</p><p className="text-sm text-mist">{p.maker} · {p.status.replaceAll("_", " ")} · recorded check: {p.checked_on}</p><p className="mt-1">{p.what_it_does}</p><ul className="mt-2 list-disc space-y-1 pl-5">{p.sources.map((s, i) => <li key={`${s.url}-${i}`}><Ref href={s.url}>{s.label}</Ref></li>)}</ul></li>)}</ul>
          </section>
          <p>The Shark reference catalogue was researched on {book.meta.researched}; its recorded case-book version is {book.meta.version}. All case and persona sources are linked under each Shark above. Historical reports are paraphrased; the scoring interpretations are this project’s own.</p>
          <p><Ref href={source("config/tank/shelf.ts")}>Complete product catalogue and six-field descriptions</Ref> · <Ref href={`${REPO}/tree/main/tests`}>Calculation and workflow tests</Ref> · <Ref href={`${REPO}/tree/main/backend/tests`}>Geometry and embedding tests</Ref> · <Ref href={REPO}>Project repository</Ref>.</p>
        </Topic>
  </article>;
}
