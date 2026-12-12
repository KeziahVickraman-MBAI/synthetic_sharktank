import Link from "next/link";
import type { Metadata } from "next";
import ResourceReport from "@/components/tank/ResourceReport";
import ReportPrintButton from "@/components/tank/ReportPrintButton";
import "./report.css";

export const metadata: Metadata = {
  title: "Resource and model training · Synthetic Shark Tank",
  description: "A methodology report covering model choices, score calculations, Shark personas and linked references.",
};

const contents = [
  ["resource-metrics", "Novelty, practicality & AI chat", "The two chart axes, their formulas, and the comparison with a direct AI chat"],
  ["resource-shark-scores", "Shark scores", "Lenses, ranking and disagreement"],
  ["resource-design", "Prototype review", "Design dimensions and print checks"],
  ["resource-models", "Models & training", "Model choices, prompting and sample mode"],
  ["resource-personas", "Roles & personas", "Rationale, case rules and evidence"],
  ["resource-products", "Products fed in", "The gadgets, videos and platforms behind the ideas"],
  ["resource-sources", "Reference library", "Frameworks, product sources and code"],
];

export default function ResourcesPage() {
  return <main id="main-content" className="resource-report-report">
    <div className="resource-report-toolbar print:hidden">
      <Link href="/" className="dt-link text-sm">← Synthetic Shark Tank</Link>
      <ReportPrintButton />
    </div>
    <header className="resource-report-cover">
      <p className="resource-report-eyebrow">Synthetic Shark Tank / Methodology report</p>
      <h1>Resource and<br />model training</h1>
      <p className="resource-report-subtitle">How ideas are generated, how scores are calculated, and what grounds the Sharks’ judgement.</p>
      <div className="resource-report-coverMeta"><span>Methods · Models · Evidence</span><span>MGMT6114 / Creative Idea</span></div>
    </header>

    <section className="resource-report-overview" aria-labelledby="overview-title">
      <p className="resource-report-eyebrow">At a glance</p>
      <h2 id="overview-title">From your brief to a decision</h2>
      <ol className="resource-report-flow">
        {[["01", "Frame", "Your brief + creative prompts"], ["02", "Generate", "Your ideas + the obvious AI answers"], ["03", "Evaluate", "Novelty × practicality, design and Shark reviews"], ["04", "Decide", "Compare feedback and plan a test"]].map(([n, title, detail]) => <li key={n}><span>{n}</span><strong>{title}</strong><p>{detail}</p></li>)}
      </ol>
      <div className="resource-report-scoreCards">
        <div><span>Novelty</span><strong>0–100</strong><p>Distance from what AI suggests when simply asked, in this run.</p></div>
        <div><span>Practicality</span><strong>0–100</strong><p>AI estimate against your brief’s limits; the Sharks’ score once judged.</p></div>
        <div><span>Design review</span><strong>1–10</strong><p>Six dimensions of the proposed physical design.</p></div>
        <div><span>Shark assessment</span><strong>0–30</strong><p>Three averaged lenses, less the Contrarian penalty.</p></div>
      </div>
      <figure className="resource-report-scale">
        <figcaption><strong>Reading novelty</strong><span>Illustrative scale · relative distance, not percentage originality</span></figcaption>
        <div className="resource-report-track" aria-hidden="true" />
        <div className="resource-report-ticks"><span><b>0</b>Near baseline</span><span><b>20</b>1× radius</span><span><b>60</b>2× radius</span><span><b>100</b>3× radius or more</span></div>
      </figure>
      <p className="resource-report-note">Pretrained models are guided with prompts and reference material; this project does not train their weights. Scores support comparison and discussion, not proof of originality or business success.</p>
    </section>

    <nav aria-label="Report contents" className="resource-report-contents">
      <h2>In this report</h2>
      <ol>{contents.map(([id, title, note], i) => <li key={id}><a href={`#${id}`}><span>{String(i + 1).padStart(2, "0")}</span><div><strong>{title}</strong><p>{note}</p></div></a></li>)}</ol>
    </nav>
    <ResourceReport />
    <p className="resource-report-endnote">End of report · Synthetic Shark Tank <a href="#main-content" className="dt-link print:hidden">Back to top ↑</a></p>
  </main>;
}
