import { launchPlan } from "@/lib/tank/launchPlan";
import { matrixMovement } from "@/lib/tank/practicality";
import type { ReportModel } from "@/lib/tank/exports";
import type { TankSession } from "@/lib/tank/types";
import PracticalityMatrix from "../ideas/PracticalityMatrix";
import ProductReferences from "../ideas/ProductReferences";
import Showcase from "./Showcase";
import "./project-print.css";

export default function ProjectPrint({ session, model }: { session: TankSession; model: ReportModel }) {
  const plan = launchPlan(session, model.idea);
  const movements = matrixMovement(session);
  return <article className="project-print" aria-label="Printable project report">
    <header><p>Synthetic Shark Tank · Project report</p><h1>{model.idea.name}</h1><p>{model.idea.pitch}</p><p>{session.mode === "demo" ? `${session.example ? "Example run, inspired by our in-house entrepreneur" : "Sample run"} · scripted estimates and verdicts` : "AI-assisted project · validate before investing"}</p></header>
    <section><h2>Brief and chosen concept</h2><p>{session.brief?.challenge}</p><p>{model.idea.description}</p><p><strong>Budget:</strong> {session.brief?.budget}</p><p><strong>Limits:</strong> {session.brief?.constraints.join("; ")}</p><p><strong>What-if:</strong> {session.brief?.provocation?.text}</p></section>
    <section><h2>Shark assessment</h2><p>Total: {model.rank?.total ?? "Not judged"} / 30. This is a simulated assessment, not proof of demand.</p><table><thead><tr><th>Shark</th><th>Verdict</th><th>Next test</th></tr></thead><tbody>{model.sharks.map(sh => <tr key={sh.id}><td>{sh.name}</td><td>{sh.ev.verdict}</td><td>{sh.ev.question}</td></tr>)}</tbody></table></section>
    <section className="print-page"><h2>Eight-week launch plan</h2><table><thead><tr><th>Phase</th><th>Goal</th><th>Pass if</th></tr></thead><tbody>{plan.phases.map(p => <tr key={p.id}><td>{p.label}</td><td>{p.goal}</td><td>{p.gate}</td></tr>)}</tbody></table><h3>Tasks</h3><table><thead><tr><th>Week</th><th>Task</th><th>Action</th></tr></thead><tbody>{plan.tasks.map(t => <tr key={t.id}><td>{t.week}</td><td>{t.title}</td><td>{t.detail}</td></tr>)}</tbody></table></section>
    <section className="print-page"><PracticalityMatrix session={session} /><h2>Estimate → Shark score</h2><table><thead><tr><th>Kept idea</th><th>AI estimate</th><th>Shark score</th><th>Change</th></tr></thead><tbody>{movements.map(r => <tr key={r.idea_id}><td>{r.name}</td><td>{r.estimate}</td><td>{r.shark}</td><td>{r.delta >= 0 ? "+" : ""}{r.delta}</td></tr>)}</tbody></table></section>
    <section className="print-page"><Showcase session={session} /></section>
    <section className="print-page"><h2>Product references</h2><p>Evidence supports recorded product descriptions. Suggested similarity is an assumption; product references do not affect scores.</p>{session.ideas.filter(i => i.shortlisted).map(i => <section key={i.id}><h3>{i.name}</h3><ProductReferences idea={i} full /></section>)}</section>
    <footer>Methods and full source catalogue: https://syntheticsharktank.vercel.app/resources</footer>
  </article>;
}
