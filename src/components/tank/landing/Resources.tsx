// "Resources and model training" at the foot of the landing page: how every score is worked out,
// which models are used and why, the Sharks' roles and personas, and every source behind them.
// Counts and source lists are read from the data files themselves (the shelf, the case book, the
// knowledge graph), so this page cannot drift from what the app actually uses.
// Server component: no state, no browser code.
import { SHELF, SHELF_INDUSTRIES } from "../../../../config/tank/shelf";
import { OPEN_MODELS, TEMPERATURE } from "../../../../config/tank/openModels";
import { SHARK_DISCLAIMER, TANK_SHARKS, modelledOnLine } from "../../../../config/tank/sharks";
import { industryById } from "../../../../config/tank/industries";
import { DESIGN_DIMENSIONS } from "@/lib/tank/designReview";
import { GPT_DEFAULT_MODEL } from "@/lib/tank/llm";
import { PENALTY_MAX, SPLIT_GAP } from "@/lib/tank/panel";
import { graphStats, loadCaseBook, loadGraph } from "@/lib/tank/sharks";
import { DECISION_LABEL } from "@/lib/tank/sharkCases";
import { LENS_MAX, SHELF_FIELD_LABELS, SHELF_FIELDS, TOTAL_MAX } from "@/lib/tank/types";
import measured from "../../../../docs/measurements/2026-12-12-shelf.json";

const A = "text-foam underline decoration-mist/60 underline-offset-2 transition-colors hover:decoration-foam";
const H3 = "text-lg font-semibold text-foam";
const P = "max-w-[720px] text-mist-hi";
const ROW = "grid gap-1 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6";

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={A}>
      {children}
    </a>
  );
}

function Formula({ children }: { children: React.ReactNode }) {
  return <p className="dt-num my-3 overflow-x-auto rounded-lg border border-line bg-navy px-4 py-3 text-sm text-foam">{children}</p>;
}

function Rows({ rows }: { rows: { term: React.ReactNode; sub?: React.ReactNode; text: React.ReactNode }[] }) {
  return (
    <ul className="mt-4 divide-y divide-line border-y border-line">
      {rows.map((r, i) => (
        <li key={i} className={ROW}>
          <span>
            <span className="block font-semibold text-foam">{r.term}</span>
            {r.sub ? <span className="block text-sm text-mist">{r.sub}</span> : null}
          </span>
          <span className="text-[15px] text-mist-hi">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

// ---------- 1. Metrics and scores ----------

export function ScoresExplained() {
  const shelfCount = SHELF.length;
  const reference = measured.reference;
  return (
    <div className="space-y-10">
      <div>
        <h3 className={H3}>Novelty: how far an idea is from what AI suggests</h3>
        <p className={`${P} mt-2`}>
          Novelty answers one question: is this idea different from what a model says when it is simply asked? It describes the idea, not the prototype, and it is measured, not judged by a model.
        </p>
        <ol className={`${P} mt-4 list-decimal space-y-2 pl-5 text-[15px]`}>
          <li>
            <span className="text-foam">The baseline.</span> Each model answers the same brief with a plain request: no what-if card, no borrowed idea, no push to be creative. These answers (&ldquo;What any AI suggests&rdquo;) are the yardstick.
          </li>
          <li>
            <span className="text-foam">Turning text into numbers.</span> Each idea&apos;s name, pitch, description and form are turned into 384 numbers (an &ldquo;embedding&rdquo;) by the bge-small-en-v1.5 model, which runs on our own server. Texts that mean similar things get similar numbers.
          </li>
          <li>
            <span className="text-foam">The centre of the obvious.</span> The average of the baseline ideas&apos; numbers is the centre. An idea&apos;s distance is its cosine distance from that centre (0 = same direction, 1 = nothing in common).
          </li>
          <li>
            <span className="text-foam">The yardstick R.</span> R is how far a typical baseline idea sits from the centre: the mean distance of the baseline ideas.
          </li>
        </ol>
        <Formula>novelty index = clamp( round( 100 × (distance ÷ R − 0.5) ÷ 2.5 ), 0, 100 )</Formula>
        <p className={`${P} text-[15px]`}>
          A typical baseline idea (distance = R) scores <span className="dt-num text-foam">20</span>. Twice as far out scores <span className="dt-num text-foam">60</span>; three times as far scores <span className="dt-num text-foam">100</span>, the top of the scale. Because R comes from each run&apos;s own baseline, the index is relative to that run&apos;s brief: compare ideas within one run, not across runs.
        </p>
        <p className={`${P} mt-3 text-[15px] text-mist`}>
          If the embedding server is not running, the app falls back to a word-matching measure (shared words and word pairs) and labels it &ldquo;lexical (fallback)&rdquo;. It is cruder: it notices shared wording, not shared meaning.
        </p>
      </div>

      <div>
        <h3 className={H3}>Shelf index: how far an idea is from products already on sale</h3>
        <p className={`${P} mt-2`}>
          Novelty against AI answers says nothing about the market. The shelf index measures distance from {shelfCount} real products, hand-checked against their makers&apos; pages and reviews (listed under &ldquo;References and resources&rdquo; below).
        </p>
        <ol className={`${P} mt-4 list-decimal space-y-2 pl-5 text-[15px]`}>
          <li>
            <span className="text-foam">The same six fields.</span> Every product and every idea is restated in six short fields: {SHELF_FIELDS.map((f) => SHELF_FIELD_LABELS[f].toLowerCase().replace(/\bai\b/, "AI")).join(", ")}. A model rewrites each idea into these fields using only what the idea says; it never sees the shelf, so it cannot steer an idea towards or away from a product. Comparing fields means we compare what a product does, not how it is worded.
          </li>
          <li>
            <span className="text-foam">Distance.</span> Each field is embedded and compared on its own. The distance between an idea and a product is the mean of the six field distances. The nearest product is the one with the smallest distance.
          </li>
          <li>
            <span className="text-foam">The yardstick R.</span> For each product on the shelf, we find its nearest rival made by another company. R is the median of those distances: how close two competing products usually are. Measured on 12 Dec 2026 with bge-small-en-v1.5, R = <span className="dt-num text-foam">{reference}</span>.
          </li>
        </ol>
        <Formula>shelf index = clamp( round( 100 × (distance to nearest product ÷ R − 0.5) ÷ 2.5 ), 0, 100 )</Formula>
        <p className={`${P} text-[15px]`}>
          This is the same curve as novelty. A score of <span className="dt-num text-foam">20</span> means the idea is as close to an existing product as two rival products are to each other. Each field is also marked <span className="text-foam">same</span> (no further than that field&apos;s typical rival distance), <span className="text-foam">close</span> (up to 1.5 times it) or <span className="text-foam">different</span>, so you can see which part of an idea is new. Only {SHELF_INDUSTRIES.length} kinds of device have a shelf so far ({SHELF_INDUSTRIES.map((id) => industryById(id)?.name ?? id).join(", ")}). Ideas in any other kind get no shelf number rather than a made-up one.
        </p>
      </div>

      <div>
        <h3 className={H3}>The chart and its four boxes</h3>
        <p className={`${P} mt-2 text-[15px]`}>
          The Ideas chart puts novelty across and the shelf index up. Both axes are split at <span className="dt-num text-foam">50</span>, which is a working choice the team can still change. The dashed line at <span className="dt-num text-foam">20</span> marks &ldquo;as close as a rival product&rdquo;.
        </p>
        <Rows
          rows={[
            { term: "Further from both references", sub: "novelty 50+, shelf 50+", text: "Away from the baseline answers and the products we know of. Worth a prototype and wider market research." },
            { term: "Obvious, not yet sold", sub: "novelty under 50, shelf 50+", text: "What the models say anyway, but not on our shelf. Check whether a real gap exists." },
            { term: "Fresh idea, already sold", sub: "novelty 50+, shelf under 50", text: "New to the models, but close to a product. Check how it could differ." },
            { term: "Me-too", sub: "both under 50", text: "Close to both. Look for a real difference in audience, price or delivery." },
          ]}
        />
        <p className={`${P} mt-3 text-[15px] text-mist`}>
          &ldquo;Ask an AI yourself&rdquo; plots a plain chatbot answer on the same chart, using the same steps, so you can compare it with the ideas from this process.
        </p>
      </div>

      <div>
        <h3 className={H3}>Shark scores: the product proposition, out of {TOTAL_MAX}</h3>
        <p className={`${P} mt-2 text-[15px]`}>
          The three lenses come from design thinking (Tim Brown, <em>Change by Design</em>, 2009). Each Shark scores each idea from 1 to {LENS_MAX} on each lens, against written anchors for 1–2, 5 and 9–10.
        </p>
        <Rows
          rows={[
            { term: "Desirability", text: "Would the household in the brief want it, understand it at once, keep using it and tell someone?" },
            { term: "Viability", text: "Does the money work: the cost to make, ship and support, the price a store can charge, and when the money comes back?" },
            { term: "Feasibility", text: "Can it be built now with parts a small seller can buy, and does it really do what the pitch says in a real home?" },
          ]}
        />
        <Formula>total = (average desirability + average viability + average feasibility) − Contrarian&apos;s penalty (0 to {PENALTY_MAX}), never below 0</Formula>
        <ul className={`${P} list-disc space-y-2 pl-5 text-[15px]`}>
          <li>Each lens is the average of the four Sharks, so the subtotal is out of {TOTAL_MAX}.</li>
          <li>
            The scale is strict on purpose: a Shark starts each lens at 5 or 6 and must be decisive on its home lens (4 or below, or 8 or above). An ordinary idea lands near 18 of 30; ideas climb by being reworked.
          </li>
          <li>Only the Contrarian (Snarks) can take points off, up to {PENALTY_MAX}, for an idea close to the obvious answer. If an idea&apos;s novelty index is 35 or below and Snarks gives no penalty, the reply is sent back.</li>
          <li>Ties go to the smaller penalty, then to fewer &ldquo;out&rdquo; votes.</li>
          <li>Two Sharks {SPLIT_GAP} or more points apart on one lens is shown as a disagreement.</li>
          <li>
            Three call-outs are worked out in code, never by a model: <span className="text-foam">most novel</span> (highest novelty index), <span className="text-foam">most practical</span> (highest average of feasibility and viability) and <span className="text-foam">most integrated</span> (highest weakest lens, so nothing is weak).
          </li>
        </ul>
      </div>

      <div>
        <h3 className={H3}>Design scores and the print check: the 3D prototype</h3>
        <p className={`${P} mt-2 text-[15px]`}>
          On Prototype, the 3D model is scored 1 to 10 on the course&apos;s design criteria (MGMT6114 &ldquo;Criteria&rdquo; slide), each with one sentence of evidence from this design:{" "}
          {DESIGN_DIMENSIONS.map((d) => d.label.toLowerCase()).join(", ")}. The print check asks whether the model prints as one solid piece on a 220 × 220 × 250 mm printer.
        </p>
        <p className={`${P} mt-3 text-[15px] text-mist`}>
          The three measures are kept apart: novelty describes the idea, design scores the prototype, and Shark scores the business proposition.
        </p>
      </div>
    </div>
  );
}

// ---------- 2. Model choice ----------

export function ModelChoice() {
  const glm = OPEN_MODELS.find((m) => m.id === "glm")!;
  const kimi = OPEN_MODELS.find((m) => m.id === "kimi")!;
  return (
    <div>
      <p className={P}>
        A single model can only show you its own habits. Three models from three different labs, given the same brief, show where they agree (the obvious answer) and where they differ. Nothing is fine-tuned: every model is used as it is, and steered only by its prompts, which are kept as versioned files in the project.
      </p>
      <Rows
        rows={[
          {
            term: "Claude",
            sub: "Anthropic · default claude-opus-5-5",
            text: "The main lane, and the tested judge for the Sharks: in our runs the personas held best on Claude, with distinct voices and rules applied. A closed model reached through Anthropic's API.",
          },
          {
            term: "GLM",
            sub: `Z.ai · ${glm.fallback}`,
            text: "An open-weight model from a different lab and training set. Reached through the Hugging Face router, so its model id can be moved to a newer release without code changes.",
          },
          {
            term: "Kimi",
            sub: `Moonshot · ${kimi.fallback}`,
            text: "A second open-weight model, so the comparison is not one closed model against one open one. Same router and settings as GLM.",
          },
          {
            term: "GPT",
            sub: `OpenAI · default ${GPT_DEFAULT_MODEL}`,
            text: "Used only in “Ask an AI yourself”, as the chatbot most people would try first. It does not write ideas or judge, so the three idea lanes stay comparable.",
          },
          {
            term: "bge-small-en-v1.5",
            sub: "BAAI · 384 numbers per text",
            text: "The embedding model behind both novelty and the shelf index. Small (about 65 MB), well ranked for semantic similarity, runs on our own server so no idea text leaves it, and gives the same numbers for the same text every time.",
          },
          {
            term: "manifold3d",
            sub: "3D geometry engine",
            text: "Builds the printable solid from each idea's shape program and checks that it is one closed piece. The model writes the shape; the engine, not the model, decides whether it is valid.",
          },
        ]}
      />
      <h3 className={`${H3} mt-8`}>Settings that matter</h3>
      <ul className={`${P} mt-2 list-disc space-y-2 pl-5 text-[15px]`}>
        <li>
          Temperature (how much randomness a model is allowed): {TEMPERATURE.ideas.toFixed(1)} for ideas, to spread them out, and {TEMPERATURE.sharks} for the Sharks, so judging is steady. Claude and GPT use their own defaults.
        </li>
        <li>Every reply must match a fixed format (a JSON schema). Replies that break it, or break the Sharks&apos; quality checks, are sent back once with the reason.</li>
        <li>
          A <span className="text-foam">sample run</span> calls no model at all: every model answer is scripted, so the demo works without keys and gives the same result every time. The distances and positions are still measured when the embedding server is running. A sample run is labelled on every screen.
        </li>
        <li>Every call is written to the run log with its prompt version, model and timing.</li>
      </ul>
    </div>
  );
}

// ---------- 3. Shark roles ----------

const WHY_ROLE: Record<string, string> = {
  parks: "A store owner sells to shoppers first. Parks asks the shopper's question: do I get it, and do I want it?",
  bucks: "A good idea that loses money is not a product. Bucks owns viability: unit cost, margin, repeat purchase and payback.",
  sparks: "A gadget lives or dies on its story. Sparks judges the buyer, the brand and whether the claims can be proved, a second view of desirability from marketing rather than retail.",
  snarks: "Models drift towards the average answer. Without a sceptic, a friendly panel rewards the obvious. Snarks owns feasibility, where AI hardware most often fails, and is the only Shark that can take points off for being generic.",
};

export function SharkRoles() {
  return (
    <div>
      <p className={P}>
        The panel covers the three lenses, with one Shark that argues against the rest. Each Shark is the panel&apos;s expert on a home lens and must be decisive there, so the panel disagrees in useful places instead of averaging into one bland score.
      </p>
      <Rows
        rows={TANK_SHARKS.map((s) => ({
          term: s.name,
          sub: (
            <>
              {s.role}
              <br />
              Home lens: {s.home.join(", ")}
              <br />
              Modelled on {s.modelled_on.join(" and ")}
            </>
          ),
          text: (
            <>
              <span className="block">{s.intro}</span>
              <span className="mt-2 block text-mist">{WHY_ROLE[s.id]}</span>
            </>
          ),
        }))}
      />
      <p className={`${P} mt-4 text-[15px] text-mist`}>
        Why two Sharks on desirability? For an AI gadget sold online, wanting it (Parks) and trusting it enough to buy (Sparks) are separate risks. Feasibility gets the sceptic because AI hardware most often fails on &ldquo;does it really work in a real home?&rdquo;
      </p>
    </div>
  );
}

// ---------- 4. Shark personas ----------

export function SharkPersonas() {
  const book = loadCaseBook();
  const g = graphStats(loadGraph());
  const perShark = TANK_SHARKS.map((s) => ({ s, cases: book.cases.filter((c) => c.shark === s.id).length, rules: book.rules.filter((r) => r.shark === s.id).length }));
  return (
    <div className="space-y-8">
      <div>
        <h3 className={H3}>Why the Sharks need personas</h3>
        <p className={`${P} mt-2 text-[15px]`}>
          Asked to &ldquo;judge this idea&rdquo;, a model gives one polite, generic voice. In an early test with a small open model and no record, all four Sharks sounded the same (&ldquo;offers a robust and reliable solution&rdquo;), the scores bunched at 7 to 9, and the obvious control idea scored level with the real ideas. A persona tied to a real decision record fixes three things:
        </p>
        <ul className={`${P} mt-3 list-disc space-y-2 pl-5 text-[15px]`}>
          <li>
            <span className="text-foam">Disagreement.</span> Different investors decide differently, so the panel splits where real investors would, and you see the trade-off.
          </li>
          <li>
            <span className="text-foam">Reasons you can check.</span> Each verdict can be traced to a rule and the real pitch decisions it was read from, instead of a model&apos;s taste.
          </li>
          <li>
            <span className="text-foam">A brake on the obvious.</span> The Contrarian&apos;s record gives it grounds to punish generic ideas, which is the point of the whole project.
          </li>
        </ul>
      </div>

      <div>
        <h3 className={H3}>How the personas are &ldquo;trained&rdquo;</h3>
        <p className={`${P} mt-2 text-[15px]`}>
          No model is fine-tuned. &ldquo;Training&rdquo; here means grounding: each Shark is given its record in the prompt and told to judge by it. The record has four layers, all in plain files:
        </p>
        <Rows
          rows={[
            { term: "Knowledge graph", sub: `${g.nodes} nodes · ${g.sources} sources`, text: "Each Shark's expertise, ways of deciding, well-known deals and pet hates, joined by typed links. Every claim has a source link." },
            { term: "Case book", sub: `${book.cases.length} real pitch decisions`, text: "Publicly reported Shark Tank (US) decisions by the investor each Shark is modelled on, favouring consumer tech, gadgets, smart home and e-commerce: the product, year, decision, terms, the stated reason (paraphrased) and a source link." },
            { term: "Rules", sub: `${book.rules.length} rules`, text: "3 to 5 per lens per Shark, read from the cases. Each names a feature of an idea and how many points it moves a lens, e.g. “marks desirability down when it takes a paragraph to say what the product is”. The rules are our reading of the cases, not something the investors said." },
            { term: "Question patterns", sub: `${book.questions.length} patterns`, text: "Each Shark's typical tough questions, each linked to the cases that show it, e.g. “How often is it wrong, and how do you know?”" },
          ]}
        />
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-[15px] text-mist-hi sm:grid-cols-2 lg:grid-cols-4">
          {perShark.map(({ s, cases, rules }) => (
            <li key={s.id}>
              <span className="font-semibold text-foam">{s.name}</span>: {cases} cases, {rules} rules
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className={H3}>How a verdict is made</h3>
        <ol className={`${P} mt-2 list-decimal space-y-2 pl-5 text-[15px]`}>
          <li>Each idea is read for features: what it senses with, cloud or on the device, subscription or refill, safety claims, whether it can be shown working in seconds, a rough parts cost.</li>
          <li>Each Shark&apos;s prompt gets its rules, the 5 cases from its own book most like the ideas being judged (scored by shared tags, rules that fire and shared words) and its usual questions.</li>
          <li>The Shark scores the three lenses, says in or out, writes a verdict of at least two sentences, asks one tough question and suggests the one change that would raise its lowest score.</li>
          <li>Code checks every reply: scores in range, verdicts specific enough, the question a real question, and the Contrarian&apos;s penalty consistent with the measured novelty. A failing reply is sent back once; if it fails again, that Shark&apos;s scripted verdict is used and the screen says so.</li>
        </ol>
      </div>

      <div>
        <h3 className={H3}>Honesty rules</h3>
        <ul className={`${P} mt-2 list-disc space-y-2 pl-5 text-[15px]`}>
          <li>The Sharks are cartoon characters with their own names and pictures. No photos or likenesses of real people.</li>
          <li>Wherever a Shark appears, it says whose record it is modelled on (&ldquo;{modelledOnLine("parks")}&rdquo;).</li>
          <li>A verdict is never presented as something a real person said. Cases are paraphrased with a link; nothing is quoted or invented, and cases with no published reason were left out.</li>
          <li>Only material about how the investors judge products is used: nothing personal.</li>
        </ul>
        <p className={`${P} mt-3 text-[15px] text-mist`}>{SHARK_DISCLAIMER}</p>
      </div>
    </div>
  );
}

// ---------- 5. References ----------

const METHOD_REFS: { label: string; href?: string; note: string }[] = [
  { label: "Design Council: the Double Diamond", href: "https://www.designcouncil.org.uk/our-resources/the-double-diamond/", note: "The open-up, narrow-down structure the six steps follow." },
  { label: "Tim Brown, Change by Design (HarperBusiness, 2009)", note: "Desirability, viability and feasibility: the three lenses the Sharks score." },
  { label: "MGMT6114 course slides: design criteria", note: "Usability, practicality, functionality, form, aesthetics and feel: the prototype's design scores." },
];

const MODEL_REFS: { label: string; href: string; note: string }[] = [
  { label: "Anthropic: Claude models", href: "https://docs.anthropic.com/en/docs/about-claude/models", note: "The Claude lane." },
  { label: "Z.ai GLM on Hugging Face", href: "https://huggingface.co/zai-org", note: "The GLM lane." },
  { label: "Moonshot Kimi on Hugging Face", href: "https://huggingface.co/moonshotai", note: "The Kimi lane." },
  { label: "Hugging Face Inference Providers", href: "https://huggingface.co/docs/inference-providers", note: "The router GLM and Kimi are called through." },
  { label: "OpenAI models", href: "https://platform.openai.com/docs/models", note: "GPT, for “Ask an AI yourself”." },
  { label: "BAAI/bge-small-en-v1.5", href: "https://huggingface.co/BAAI/bge-small-en-v1.5", note: "The embedding model behind novelty and the shelf index." },
  { label: "Xiao et al., C-Pack: Packed Resources for General Chinese Embeddings (2023)", href: "https://arxiv.org/abs/2309.07597", note: "The paper that introduced the BGE embedding models." },
  { label: "FastEmbed (Qdrant)", href: "https://github.com/qdrant/fastembed", note: "Runs the embedding model on our server." },
  { label: "Manifold (manifold3d)", href: "https://github.com/elalish/manifold", note: "The 3D geometry engine for the printable prototypes." },
];

function RefList({ items }: { items: { label: string; href?: string; note: string }[] }) {
  return (
    <ul className="mt-3 divide-y divide-line border-y border-line">
      {items.map((r) => (
        <li key={r.label} className={ROW}>
          <span className="font-medium">{r.href ? <Ext href={r.href}>{r.label}</Ext> : <span className="text-foam">{r.label}</span>}</span>
          <span className="text-[15px] text-mist-hi">{r.note}</span>
        </li>
      ))}
    </ul>
  );
}

function SubFold({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <details className="group/sub border-b border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-baseline gap-2 py-3 [&::-webkit-details-marker]:hidden">
        <span className="font-semibold text-foam">{title}</span>
        <span className="text-sm text-mist">{note}</span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

export function References() {
  const book = loadCaseBook();
  const graph = loadGraph();
  const graphSources = [...new Set(graph.nodes.flatMap((n) => ("source" in n ? [n.source, "also_source" in n ? n.also_source : null] : [])).filter((u): u is string => typeof u === "string" && !!u))];
  return (
    <div className="space-y-8">
      <div>
        <h3 className={H3}>Method and frameworks</h3>
        <RefList items={METHOD_REFS} />
      </div>
      <div>
        <h3 className={H3}>Models and tools</h3>
        <RefList items={MODEL_REFS} />
      </div>
      <div>
        <h3 className={H3}>Data behind the scores and the Sharks</h3>
        <p className={`${P} mt-2 text-[15px]`}>Every entry below links to the page it was checked against. Prices and availability change; each product shows the date it was checked.</p>
        <div className="mt-3 border-t border-line">
          <SubFold title={`Product shelf (${SHELF.length} products)`} note="Real products the shelf index measures against">
            {SHELF_INDUSTRIES.map((ind) => (
              <div key={ind} className="mt-4">
                <p className="text-sm font-semibold text-mist">{industryById(ind)?.name ?? ind}</p>
                <ul className="mt-2 space-y-2 text-[15px] text-mist-hi">
                  {SHELF.filter((p) => p.industry === ind).map((p) => (
                    <li key={p.id}>
                      <span className="text-foam">{p.name}</span> ({p.maker}
                      {p.status !== "on_sale" ? `, ${p.status === "exited" ? "no longer sold" : "acquired"}` : ""}, checked {p.checked_on}):{" "}
                      {p.sources.map((s, i) => (
                        <span key={s.url}>
                          {i ? ", " : ""}
                          <Ext href={s.url}>{s.label}</Ext>
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </SubFold>
          {TANK_SHARKS.map((s) => {
            const cases = book.cases.filter((c) => c.shark === s.id);
            return (
              <SubFold key={s.id} title={`${s.name}'s case book (${cases.length} cases)`} note={`Decisions by ${s.modelled_on.join(" and ")}`}>
                <ul className="mt-2 space-y-2 text-[15px] text-mist-hi">
                  {cases.map((c) => (
                    <li key={c.id}>
                      <Ext href={c.source}>{c.product}</Ext> <span className="text-mist">({c.year}, {DECISION_LABEL[c.decision].toLowerCase()}{s.modelled_on.length > 1 ? `, ${c.investor}` : ""})</span>
                    </li>
                  ))}
                </ul>
              </SubFold>
            );
          })}
          <SubFold title={`Knowledge graph sources (${graphSources.length})`} note="Behind the Sharks' expertise, styles, deals and pet hates">
            <ul className="mt-2 space-y-1 text-[15px] break-all text-mist-hi">
              {graphSources.map((u) => (
                <li key={u}>
                  <Ext href={u}>{u.replace(/^https:\/\/(www\.)?/, "")}</Ext>
                </li>
              ))}
            </ul>
          </SubFold>
        </div>
      </div>
      <div>
        <h3 className={H3}>In the project files</h3>
        <ul className={`${P} mt-2 list-disc space-y-1 pl-5 text-[15px]`}>
          <li>The maths: src/lib/tank/novelty.ts and src/lib/tank/shelf.ts</li>
          <li>The shelf: config/tank/shelf.ts; the measurement: docs/measurements/2026-12-12-shelf.json</li>
          <li>The Sharks: config/tank/shark-graph.json, config/tank/shark-cases.json and docs/sharks.md</li>
          <li>Every prompt, versioned: the prompts folder</li>
        </ul>
      </div>
    </div>
  );
}
