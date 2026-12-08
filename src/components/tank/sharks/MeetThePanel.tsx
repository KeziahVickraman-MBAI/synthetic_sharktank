"use client";
// "Meet the panel": the four Sharks exactly as loaded from the knowledge graph
// (config/tank/shark-graph.json), and the five lenses with their frameworks.
// Everything shown comes from sharkPersona(), which walks the graph's edges.
import { BODEN, DRUCKER, FRAMEWORK_SOURCES, LENS_FRAMEWORKS } from "../../../../config/tank/frameworks";
import { allPersonas, DEAL_OUTCOME_WORDS, graphStats, type SharkPersona } from "@/lib/tank/sharks";
import { Badge } from "@/components/ui/badge";
import { SharkBadge } from "@/components/tank/SharkPortrait";

const shared = (names: string[]) => (names.length ? ` Shared with ${names.join(" and ")}.` : "");

function Persona({ p }: { p: SharkPersona }) {
  return (
    <details className={`rounded-xl border bg-navy p-4 ${p.contrarian ? "border-coral" : "border-line"}`}>
      <summary className="cursor-pointer list-none">
        <SharkBadge id={p.id} size={56} focus />
        <span className="mt-3 block text-sm text-foam">&ldquo;{p.signature}&rdquo;</span>
        <span className="mt-2 block text-sm text-mist">
          {p.expertise.length} areas of expertise, {p.styles.length} investment style{p.styles.length === 1 ? "" : "s"}, {p.deals.length} past deals, {p.pet_hates.length} pet hates. <span className="dt-link">Show the persona</span>
        </span>
      </summary>
      <div className="mt-4 space-y-4 border-t border-line pt-4 text-sm">
        <p className="text-mist">
          <span className="font-medium text-foam">Voice. </span>
          {p.voice}
        </p>
        <div>
          <h4 className="font-medium text-foam">Expertise</h4>
          <ul className="mt-1 space-y-1 text-mist">
            {p.expertise.map((e) => (
              <li key={e.id}>
                <span className="text-foam">{e.label}.</span> {e.detail}
                {shared(e.shared_with)}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-medium text-foam">Investment style</h4>
          <ul className="mt-1 space-y-1 text-mist">
            {p.styles.map((s) => (
              <li key={s.id}>
                <span className="text-foam">{s.label}.</span> Decides by: {s.decides_by} Will not fund: {s.wont_fund}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="flex items-center gap-2 font-medium text-foam">
            Past deals <Badge tone="outline">Fictional</Badge>
          </h4>
          <ul className="mt-1 space-y-2 text-mist">
            {p.deals.map((d) => (
              <li key={d.id}>
                <span className="text-foam">
                  {d.label} <span className="dt-num">({d.year}, {DEAL_OUTCOME_WORDS[d.outcome]})</span>.
                </span>{" "}
                {d.product} {d.what_happened} <span className="text-foam">Lesson: {d.lesson}</span>
                {d.taught.length > 0 && ` Taught the pet hate: ${d.taught.join(", ")}.`}
                {shared(d.shared_with)}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-medium text-foam">Pet hates</h4>
          <ul className="mt-1 space-y-1 text-mist">
            {p.pet_hates.map((h) => (
              <li key={h.id}>
                <span className="text-foam">{h.label}.</span> {h.detail}
                {shared(h.shared_with)}
              </li>
            ))}
          </ul>
        </div>
        {p.clashes.length > 0 && (
          <div>
            <h4 className="font-medium text-foam">Usually clashes with</h4>
            <ul className="mt-1 space-y-1 text-mist">
              {p.clashes.map((c) => (
                <li key={c.with_id}>
                  <span className="text-foam">{c.with_name}.</span> {c.note}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

function Frameworks() {
  return (
    <div className="space-y-4">
      <h3 className="text-xl">The five lenses</h3>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {LENS_FRAMEWORKS.map((l) => (
          <li key={l.id} className="rounded-xl border border-line bg-navy p-4">
            <p className="text-xs text-mist">{l.framework}</p>
            <p className="mt-1 font-semibold text-foam">{l.label}</p>
            <p className="mt-1 text-sm text-mist">{l.question}</p>
          </li>
        ))}
      </ul>
      <details className="rounded-xl border border-line bg-navy p-4 text-sm">
        <summary className="cursor-pointer font-medium text-foam">How each lens is scored, Drucker&apos;s seven sources and Boden&apos;s levels</summary>
        <div className="mt-4 space-y-6 text-mist">
          <div className="space-y-3">
            {LENS_FRAMEWORKS.map((l) => (
              <div key={l.id}>
                <p className="font-medium text-foam">{l.label}. <span className="font-normal text-mist">{l.gloss}</span></p>
                <ul className="mt-1 space-y-1">
                  <li><span className="dt-num text-foam">1–2</span> {l.anchors.low}</li>
                  <li><span className="dt-num text-foam">5</span> {l.anchors.mid}</li>
                  <li><span className="dt-num text-foam">9–10</span> {l.anchors.high}</li>
                </ul>
              </div>
            ))}
          </div>
          <div>
            <p className="font-medium text-foam">Market need: Drucker&apos;s seven sources of innovation</p>
            <ol className="mt-1 space-y-1">
              {DRUCKER.map((d) => (
                <li key={d.id}>
                  <span className="text-foam">{d.n ? `${d.n}. ` : ""}{d.label}.</span> {d.gloss}
                </li>
              ))}
            </ol>
          </div>
          <div>
            <p className="font-medium text-foam">Novelty: Boden&apos;s levels of creativity</p>
            <ul className="mt-1 space-y-1">
              {BODEN.map((b) => (
                <li key={b.id}>
                  <span className="text-foam">{b.label}</span> <span className="dt-num">(usually {b.band[0]} to {b.band[1]})</span>. {b.gloss}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs">
            Sources. {FRAMEWORK_SOURCES.design_thinking} {FRAMEWORK_SOURCES.drucker} {FRAMEWORK_SOURCES.boden}
          </p>
        </div>
      </details>
    </div>
  );
}

export default function MeetThePanel({ collapsed = false }: { collapsed?: boolean }) {
  const personas = allPersonas();
  const stats = graphStats();
  const body = (
    <div className="space-y-8">
      <p className="text-sm text-mist">
        The Sharks are simulated judges loaded from a knowledge graph: <span className="dt-num text-foam">{stats.nodes}</span> nodes ({stats.byType.shark} Sharks, {stats.byType.expertise} areas of expertise, {stats.byType.investment_style} investment styles,{" "}
        {stats.byType.past_deal} past deals, {stats.byType.pet_hate} pet hates) joined by <span className="dt-num text-foam">{stats.edges}</span> typed links; {stats.shared} nodes are shared by two Sharks. They are invented characters and every past deal is fictional.
      </p>
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
        {personas.map((p) => (
          <Persona key={p.id} p={p} />
        ))}
      </div>
      <Frameworks />
    </div>
  );
  if (collapsed)
    return (
      <details className="rounded-xl border border-line bg-navy p-6">
        <summary className="cursor-pointer text-xl font-semibold text-foam">Meet the panel and the frameworks</summary>
        <div className="mt-6">{body}</div>
      </details>
    );
  return (
    <section className="space-y-4">
      <h2 className="text-2xl">Meet the panel</h2>
      {body}
    </section>
  );
}
