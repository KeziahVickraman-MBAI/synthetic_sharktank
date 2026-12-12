import "server-only";
import type { ReactNode } from "react";
import { TANK_SHARKS, SHARK_DISCLAIMER } from "../../../config/tank/sharks";
import { SHELF } from "../../../config/tank/shelf";
import { LENS_FRAMEWORKS, ANCHOR_BANDS } from "../../../config/tank/frameworks";
import { OPEN_MODELS, TEMPERATURE } from "../../../config/tank/openModels";
import { allPersonas } from "@/lib/tank/sharks";
import { loadCaseBook } from "@/lib/tank/sharkCases";
import { DESIGN_DIMENSIONS } from "@/lib/tank/designReview";
import MethodFold from "./landing/MethodFold";

const REPO = "https://github.com/KeziahVickraman-MBAI/synthetic_sharktank";
const source = (path: string) => `${REPO}/blob/main/${path}`;
function Ref({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="dt-link break-words">{children}<span className="sr-only"> (opens in a new tab)</span></a>;
}
function Topic({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return <details id={id} className="scroll-mt-32 border-b border-line py-2">
    <summary className="cursor-pointer py-3 text-foam"><span className="font-semibold">{title}</span><span className="mt-1 block pl-4 text-sm font-normal text-mist">{note}</span></summary>
    <div className="space-y-5 py-4 text-[15px] leading-relaxed text-mist-hi">{children}</div>
  </details>;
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

export default function ResourceGuide() {
  const book = loadCaseBook();
  const personas = allPersonas();
  return <footer className="mt-auto border-t border-line bg-abyss print:hidden">
    <div className="mx-auto max-w-[1200px] px-6 py-8 lg:px-8">
      <MethodFold id="resource-and-model-training" title="Resource and model training" note="How the models work, how scores are calculated, and the sources behind the Sharks.">
        <p className="max-w-3xl py-5 text-[15px] leading-relaxed text-mist-hi">This project uses pretrained models. It does not train or fine-tune their weights. Here, “model training” means the prompts, reference material, persona instructions and evaluation rules used to guide them. The calculations below describe this application, not an independently validated measure of creativity or business success.</p>

        <Topic id="resource-metrics" title="1. Novelty and comparison metrics" note="What the numbers mean, their formulas, and their limits.">
          <Table headings={["Measure", "Meaning", "How to read it"]} rows={[
            ["Novelty · 0–100", "Distance from the centre of the baseline AI answers in this run.", "20 = one baseline radius; 60 = twice that radius; 100 = three times or further."],
            ["Design scores · 1–10", "A review of the physical design and its measured geometry.", "Shown separately from novelty and the Sharks’ business assessment."],
            ["Shark total · 0–30", "Average desirability, viability and feasibility, less the Contrarian penalty.", "A simulated judgement for deciding what to test next."],
          ]} />
          <h3 className="font-semibold text-foam">Novelty: distance from baseline AI answers</h3>
          <p>The name, pitch, description and form of each idea are embedded as a vector. Vectors are normalised to unit length. The baseline centre is the mean of the baseline vectors; the baseline radius is their mean cosine distance from that centre. All baseline ideas in the run contribute—not just those in the currently visible industry.</p>
          <Formula>cosine distance(a, b) = 1 − dot(a, b) / (‖a‖ × ‖b‖)</Formula>
          <Formula>novelty = clamp(round(100 × (distance / baseline radius − 0.5) / 2.5), 0, 100)</Formula>
          <p>Example: a radius of 0.10 and an idea distance of 0.20 gives a novelty score of 60. These are relative units, not “60% original.” When the radius is effectively zero, the code returns 0 at the centre and 100 elsewhere; that is a degenerate comparison, not strong evidence of novelty. Without a baseline, novelty cannot be calculated.</p>
          <details className="rounded-lg border border-line p-4">
            <summary className="cursor-pointer font-medium text-foam">Archived shelf calculation (older runs only)</summary>
            <div className="mt-4 space-y-4">
              <p>The shelf score has been removed from the interface. This calculation is retained only to explain older saved measurements; it is not part of the current novelty comparison.</p>
          <h3 className="font-semibold text-foam">Shelf: distance from reference products</h3>
          <p>Ideas and products use the same six fields: where it lives, physical form, input, output, AI job and revenue model. Each field is embedded separately. The product distance is the equally weighted mean of the six cosine distances. The nearest match is searched across the whole catalogue, including withdrawn products retained as historical references.</p>
          <Formula>D(idea, product) = (d₁ + d₂ + d₃ + d₄ + d₅ + d₆) / 6</Formula>
          <p>For each catalogue product, find the closest product from a different maker. R is the median of those nearest-rival distances; a maker’s own variants are excluded from this calibration.</p>
          <Formula>shelf = clamp(round(100 × (nearest product distance / R − 0.5) / 2.5), 0, 100)</Formula>
          <p>Field labels use the median distance for that field to the same nearest rivals: “same” at or below that reference, “close” up to 1.5 times it, and “different” above that. Up to two runner-up products are stored; differences within 0.01 of the closest distance are reported as near-ties. If R is zero, the shelf index is 0. An industry with no shelf coverage gets no shelf score.</p>
            </div>
          </details>
          <Table headings={["Other metric", "Calculation / interpretation"]} rows={[
            ["Chart axes", "A single horizontal novelty scale compares baseline answers, your ideas and direct AI-chat answers. Higher means further from the run’s baseline; the rows are categories, not a second score."],
            ["Diversity", "Mean cosine distance across every pair of ideas in a set; 0 for fewer than two ideas."],
            ["Diversity uplift", "Platform-set diversity ÷ baseline-set diversity, rounded to two decimals; null if either set has fewer than two ideas or baseline diversity is effectively zero."],
            ["Set averages", "Mean distance from the baseline centre (four decimals) and mean novelty index (nearest integer), alongside the number of ideas in each set."],
            ["Model agreement", "Nearest-other-model distance is the smallest distance to an idea from another model. Centre gaps compare model-specific centroids; smaller means more similar. These are not confidence scores."],
            ["Rarity", "Mean distance to the three nearest neighbours among all ideas (or fewer if necessary). Rank 1 is the most distant; ties use distance from the baseline centre, then input order."],
            ["Earlier divergence map", "Two principal components of the centred vector similarities. Its plotted coordinates are a projection, not the novelty score. The current industry idea map is a navigation layout, not a distance plot."],
          ]} />
          <p>A high score can reflect unusual wording or an incomplete reference set. It does not establish patent novelty, market demand, technical feasibility or absence of competitors. Scores can change when the baseline, catalogue, text or embedding engine changes.</p>
          <p><Ref href={source("src/lib/tank/novelty.ts")}>Novelty calculations</Ref> · <Ref href={source("src/lib/tank/shelf.ts")}>Shelf calculations</Ref> · <Ref href={source("src/lib/tank/askServer.ts")}>Direct-chat measurement</Ref></p>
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
          <details className="rounded-lg border border-line p-4"><summary className="cursor-pointer font-medium text-foam">Exact sample-design formulas</summary>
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
          </details>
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
          <p>The same structured brief is used across the idea-generation lanes. The what-if and distant analogy guide the exploratory ideas. Baseline prompts omit that creative intervention. Different models provide alternative suggestions; this is not an ensemble vote or a controlled benchmark proving one vendor is better.</p>
          <Table headings={["Model / service", "Role in this app", "What the choice means"]} rows={[
            ["Claude · Anthropic", "Idea generation and supported helper/judging tasks; also direct AI chat.", "A configured pretrained Claude model. Choosing it changes the generator or judge, not the scoring formulas."],
            ...OPEN_MODELS.map((m) => [`${m.label} · ${m.vendor}`, `Separate generation lane through the Hugging Face router; also supported for direct chat and judging. Repository default: ${m.fallback}.`, "Model identifiers can be overridden by deployment configuration; the served model recorded in the run log is authoritative."]),
            ["GPT · OpenAI", "Direct AI-chat comparison.", "An additional comparison option, not a fourth main idea-generation lane. Availability depends on the connection configured for this deployment."],
            ["BAAI/bge-small-en-v1.5", "Semantic embeddings used for distance calculations.", "Converts text into vectors; it does not generate the ideas or decide the Shark verdicts."],
          ]} />
          <p>GLM and Kimi use temperature {TEMPERATURE.ideas} for idea-generation stages and {TEMPERATURE.sharks} for panel stages. These settings encourage exploration versus steadier judging; they do not guarantee diversity or repeatability. They are not universal settings for Claude or GPT. The model chosen to judge is distinct from a Shark persona: one model can play all four roles, so four Sharks are not four independent models.</p>
          <ol className="list-decimal space-y-2 pl-6">
            <li><strong className="text-foam">Pretraining:</strong> performed by each model’s provider, outside this project.</li>
            <li><strong className="text-foam">Prompting:</strong> versioned instructions combine the brief, task, required output schema and selected creative constraints.</li>
            <li><strong className="text-foam">Reference retrieval:</strong> Shark profiles and relevant published cases are inserted into the prompt at inference time. No weight update happens.</li>
            <li><strong className="text-foam">Evaluation:</strong> generated replies are checked; distances, totals, ranking and geometry checks are calculated by application code.</li>
          </ol>
          <p>Sample mode uses scripted ideas and verdicts. Novelty prefers semantic embeddings, can reuse still-valid stored vectors, and otherwise uses a labelled 512-dimensional lexical fallback. The archived shelf measurement has no lexical fallback: sample runs can use a dated saved measurement; live runs leave it unavailable if the semantic service cannot measure it. Scores from different engines should not be treated as directly interchangeable.</p>
          <p>For an audit, retain the session export and run log: model served, prompt versions, mode, timestamps, idea versions, embedding engine, any sample fallback and the reference data matter. Prompt versions can be pinned; otherwise the latest version for that prompt is selected. Repeating a live run can produce different results.</p>
          <p><Ref href={source("src/lib/tank/llm.ts")}>Model routing and defaults</Ref> · <Ref href={source("config/tank/openModels.ts")}>Open-model settings</Ref> · <Ref href={`${REPO}/tree/main/prompts`}>All versioned prompts</Ref> · <Ref href={source("src/lib/prompts.ts")}>Prompt selection</Ref> · <Ref href={source("src/lib/tank/noveltyServer.ts")}>Novelty fallback</Ref> · <Ref href={source("src/lib/tank/shelfServer.ts")}>Shelf fallback</Ref></p>
        </Topic>

        <Topic id="resource-personas" title="5. Shark roles, personas and rationale" note="Why four viewpoints exist, and exactly what grounds their behaviour.">
          <p>Roles specify what to examine; personas specify how the judge questions and explains it. They are intended to expose different trade-offs instead of repeating one agreeable answer. They cannot remove model bias or turn simulations into independent experts. Every Shark still scores all three lenses.</p>
          <p>{SHARK_DISCLAIMER}</p>
          {TANK_SHARKS.map((shark) => {
            const persona = personas.find((p) => p.id === shark.id)!;
            const cases = book.cases.filter((c) => c.shark === shark.id);
            const rules = book.rules.filter((r) => r.shark === shark.id);
            return <details key={shark.id} className="rounded-lg border border-line p-4">
              <summary className="cursor-pointer font-semibold text-foam">{shark.name} · {shark.role}</summary>
              <div className="mt-4 space-y-4">
                <p>{shark.intro} Home lens: {shark.home.join(", ")}. This adds {shark.id === "parks" ? "a retail buyer’s view of demand and everyday usefulness" : shark.id === "bucks" ? "a check on economics, costs and return on investment" : shark.id === "sparks" ? "a distinct brand, audience and communication perspective alongside retail demand" : "a deliberate challenge to generic ideas and unsupported technology claims"}.</p>
                <p><strong className="text-foam">Persona voice:</strong> {persona.voice}</p>
                <p><strong className="text-foam">Public-record inspiration:</strong> {shark.modelled_on.join(" and ")}. The cartoon’s voice, rules and interpretations belong to this project.</p>
                <ul className="list-disc space-y-2 pl-5">{[...persona.expertise, ...persona.pet_hates].map((item) => <li key={item.id}><strong>{item.label}.</strong> {item.detail} <Ref href={item.source}>Reference</Ref></li>)}</ul>
                {persona.styles.map((style) => <p key={style.id}><strong>{style.label}.</strong> {style.decides_by} <Ref href={style.source}>Reference</Ref></p>)}
                <details><summary className="cursor-pointer py-2 font-medium text-foam">Case-derived scoring rules ({rules.length})</summary><Table headings={["Lens / effect", "Project rule", "Supporting cases"]} rows={rules.map((r) => [
                  `${r.lens}: ${r.effect > 0 ? "+" : ""}${r.effect}`, r.rule,
                  <span key={r.id}>{r.cases.map((id, i) => { const c = book.cases.find((x) => x.id === id); return c ? <span key={id}>{i > 0 && "; "}<Ref href={c.source}>{c.product}</Ref></span> : id; })}</span>,
                ])} /></details>
                <details><summary className="cursor-pointer py-2 font-medium text-foam">Published case references ({cases.length})</summary><ul className="divide-y divide-line">{cases.map((c) => <li key={c.id} className="space-y-1 py-3"><p className="font-medium text-foam">{c.product} · {c.year} · {c.decision.replaceAll("_", " ")}</p><p>{c.reason}</p><p><Ref href={c.source}>Case source</Ref>{c.also_source && <> · <Ref href={c.also_source}>Additional source</Ref></>}</p></li>)}</ul></details>
                <details><summary className="cursor-pointer py-2 font-medium text-foam">Additional persona deal references</summary><ul className="list-disc space-y-2 pl-5">{persona.deals.map((d) => <li key={d.id}><Ref href={d.source}>{d.label}</Ref>{d.also_source && <> · <Ref href={d.also_source}>Additional source</Ref></>}</li>)}</ul></details>
              </div>
            </details>;
          })}
          <p>The case retrieval score sums, over the ideas being judged: 2 per shared tag, 3 per applicable rule citing the case, and up to 3 points for shared meaningful words. The top five cases per Shark are included by default; ties follow case-book order. This retrieval score selects context—it is not the idea’s score.</p>
          <p>The optional wild-card personas in Explore serve a different purpose: they introduce an unfamiliar perspective before generation. They do not judge or directly add points. <Ref href={source("config/tank/personas.ts")}>Wild-card persona deck</Ref> · <Ref href={source("config/tank/rulebreak-cards.ts")}>What-if deck</Ref> · <Ref href={source("config/tank/analogy-domains.ts")}>Distant analogy domains</Ref>.</p>
          <p><Ref href={source("config/tank/shark-graph.json")}>Complete persona graph</Ref> · <Ref href={source("config/tank/shark-cases.json")}>Complete case book, rules and question patterns</Ref> · <Ref href={source("src/lib/tank/sharkCases.ts")}>Retrieval logic</Ref></p>
        </Topic>

        <Topic id="resource-sources" title="6. Reference library and resources" note="Frameworks, model documentation, every shelf-product source and the implementation.">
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
          <details className="rounded-lg border border-line p-4"><summary className="cursor-pointer font-medium text-foam">Product reference catalogue · {SHELF.length} entries, with every recorded source</summary>
            <p className="mt-3">These are the project’s recorded references and check dates, not a live web search. Some products are withdrawn; prices and availability may have changed. A source link supports the recorded product description, not a claim that the catalogue covers the whole market.</p>
            <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">{SHELF.map((p) => <li key={p.id} className="border-t border-line py-4"><p className="font-semibold text-foam">{p.name}</p><p className="text-sm text-mist">{p.maker} · {p.status.replaceAll("_", " ")} · recorded check: {p.checked_on}</p><p className="mt-1">{p.what_it_does}</p><ul className="mt-2 list-disc space-y-1 pl-5">{p.sources.map((s, i) => <li key={`${s.url}-${i}`}><Ref href={s.url}>{s.label}</Ref></li>)}</ul></li>)}</ul>
          </details>
          <p>The Shark reference catalogue was researched on {book.meta.researched}; its recorded case-book version is {book.meta.version}. All case and persona sources are linked under each Shark above. Historical reports are paraphrased; the scoring interpretations are this project’s own.</p>
          <p><Ref href={source("config/tank/shelf.ts")}>Complete product catalogue and six-field descriptions</Ref> · <Ref href={`${REPO}/tree/main/tests`}>Calculation and workflow tests</Ref> · <Ref href={`${REPO}/tree/main/backend/tests`}>Geometry and embedding tests</Ref> · <Ref href={REPO}>Project repository</Ref>.</p>
        </Topic>
      </MethodFold>
    </div>
  </footer>;
}
