import Link from "next/link";
import type { Metadata } from "next";
import ResourceReport, { QUESTIONS } from "@/components/tank/ResourceReport";
import { STAGES } from "@/lib/tank/flow";
import ReportPrintButton from "@/components/tank/ReportPrintButton";
import "./report.css";

export const metadata: Metadata = {
  title: "Resource and model training · Synthetic Shark Tank",
  description: "A methodology report covering model choices, score calculations, Shark personas and linked references.",
};

/** The report's contents: one entry per screen of the app (named as the app names them), then the background. */
const contents: [string, string, string][] = [
  ...STAGES.map((x, k): [string, string, string] => [`screen-${k + 1}`, `Screen ${k + 1} · ${x.title}`, x.verb]),
  ["resource-models", "Models & “training”", "Which model does which job"],
  ["resource-methods", "Design methods", "The 101 Design Methods, linked to the engine"],
  ["resource-limits", "Limits", "Short answers for the hard questions"],
  ["resource-personas", "Personas & cases", "What grounds each Shark"],
  ["resource-products", "Products fed in", "The gadgets behind the ideas"],
  ["resource-sources", "References", "Frameworks, docs and code"],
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
      <p className="resource-report-subtitle">Screen by screen: what you see, what happens behind it, and a worked example.</p>
      <div className="resource-report-coverMeta"><span>Methods · Models · Evidence</span><span>MGMT6114 / Creative Idea</span></div>
    </header>

    <section className="resource-report-overview" aria-labelledby="overview-title">
      <p className="resource-report-eyebrow">At a glance</p>
      <h2 id="overview-title">Four numbers on screen</h2>
      <div className="resource-report-scoreCards">
        <a href="#fig-5"><span>Novelty · Figure 5</span><strong>0–100</strong><p>How far from what AI suggests when simply asked.</p></a>
        <a href="#fig-6"><span>Practicality · Figure 6</span><strong>0–100</strong><p>AI estimate against the brief; the Sharks’ score once judged.</p></a>
        <a href="#fig-8"><span>Design review · Figure 8</span><strong>1–10</strong><p>Six dimensions of the physical design.</p></a>
        <a href="#fig-10"><span>Shark total · Figure 10</span><strong>0–30</strong><p>Three lenses, less the Contrarian’s penalty.</p></a>
      </div>
    </section>

    <section className="resource-report-qa" aria-labelledby="qa-title">
      <p className="resource-report-eyebrow">If someone asks</p>
      <h2 id="qa-title">Question → figure</h2>
      <ol>{QUESTIONS.map(([q, n]) => <li key={q}><a href={`#fig-${n}`}><span>Fig. {n}</span>{q}</a></li>)}</ol>
    </section>

    <nav aria-label="Report contents" className="resource-report-contents">
      <h2>In this report</h2>
      <ol>{contents.map(([id, title, note], i) => <li key={id}><a href={`#${id}`}><span>{String(i + 1).padStart(2, "0")}</span><div><strong>{title}</strong><p>{note}</p></div></a></li>)}</ol>
    </nav>
    <ResourceReport />
    <p className="resource-report-endnote">End of report · Synthetic Shark Tank <a href="#main-content" className="dt-link print:hidden">Back to top ↑</a></p>
  </main>;
}
