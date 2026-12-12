"use client";
// "Meet the Sharks": the short introduction shown before the first verdict, and the sourced
// record behind each Shark. Parks, Bucks and Sparks are simply there; then Snarks, the
// Contrarian, rises from below: a fin first, then the tile. That is the only motion on the
// screen (DESIGN.md section 6): 400ms in all, ease-out, once, and instant under reduced motion.
// The Sharks are cartoon characters. Each one's judging style is modelled on a real investor's
// public record, loaded from config/tank/shark-graph.json; nothing shown is a statement by them.
import { motion, useReducedMotion } from "motion/react";
import { LENS_FRAMEWORKS, FRAMEWORK_SOURCES } from "../../../../config/tank/frameworks";
import { modelledOnLine, SHARK_DISCLAIMER, TANK_SHARKS, type TankShark } from "../../../../config/tank/sharks";
import { allPersonas, caseStats, DEAL_STANCE_WORDS, graphStats, type SharkPersona } from "@/lib/tank/sharks";
import { TOTAL_MAX } from "@/lib/tank/types";
import { EASE } from "@/components/ui/motion";
import { FinMark } from "@/components/tank/Fin";
import { SharkPortrait } from "@/components/tank/SharkPortrait";
import SharkCaseBook from "./SharkCaseBook";

function IntroTile({ shark }: { shark: TankShark }) {
  return (
    <div className={`dt-shark-host h-full rounded-xl border bg-navy p-4 ${shark.contrarian ? "border-coral" : "border-line"}`}>
      <SharkPortrait id={shark.id} size={96} />
      <p className="mt-4 text-lg leading-tight font-semibold text-foam">{shark.name}</p>
      <p className={`text-sm ${shark.contrarian ? "text-coral" : "text-mist"}`}>{shark.role}</p>
      <p className="mt-3 text-foam">{shark.intro}</p>
      <p className="mt-3 text-sm text-mist">{modelledOnLine(shark.id)}</p>
      <SharkCaseBook sharkId={shark.id} className="mt-4" />
    </div>
  );
}

/** How long the other three are on screen before the Contrarian turns up. */
const ARRIVES_AFTER = 0.5;

/** Snarks rises from below, once: the fin breaks the surface (0 to 150ms), then the tile follows it up (150 to 400ms). */
function Emerging({ shark }: { shark: TankShark }) {
  const still = useReducedMotion();
  if (still) return <IntroTile shark={shark} />;
  return (
    <div className="relative h-full overflow-hidden rounded-xl">
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-8 flex justify-center text-coral"
        initial={{ y: 56, opacity: 0 }}
        animate={{ y: 0, opacity: [0, 1, 1, 0] }}
        transition={{ duration: 0.25, delay: ARRIVES_AFTER, ease: EASE, opacity: { duration: 0.25, delay: ARRIVES_AFTER, times: [0, 0.2, 0.6, 1] } }}
      >
        <FinMark className="size-12" />
      </motion.div>
      <motion.div className="h-full" initial={{ y: 48, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.25, delay: ARRIVES_AFTER + 0.15, ease: EASE }}>
        <IntroTile shark={shark} />
      </motion.div>
    </div>
  );
}

/** The four Sharks in a row, with one line each on how they judge and who they are modelled on. */
export function SharkIntro({ emerge = true }: { emerge?: boolean }) {
  return (
    <div className="space-y-4">
      <ul className="workspace-stack grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TANK_SHARKS.map((sh) => (
          <li key={sh.id}>{sh.contrarian && emerge ? <Emerging shark={sh} /> : <IntroTile shark={sh} />}</li>
        ))}
      </ul>
      <p className="text-sm text-mist">{SHARK_DISCLAIMER}</p>
    </div>
  );
}

const Source = ({ url, also }: { url: string; also?: string | null }) => (
  <>
    {" "}
    <a className="dt-link" href={url} target="_blank" rel="noreferrer noopener">
      Source
    </a>
    {also && (
      <>
        {", "}
        <a className="dt-link" href={also} target="_blank" rel="noreferrer noopener">
          second source
        </a>
      </>
    )}
  </>
);

function Record({ p }: { p: SharkPersona }) {
  const who = p.modelled_on.join(" and ");
  return (
    <details className={`rounded-xl border bg-navy p-4 ${p.contrarian ? "border-coral" : "border-line"}`}>
      <summary className="cursor-pointer text-foam">
        <span className="font-semibold">{p.name}</span>
        <span className="text-mist">
          : modelled on the public record of {who}. {p.deals.length} deals, {p.styles.length} ways of deciding, {p.pet_hates.length} pet hates.
        </span>
      </summary>
      <div className="mt-4 space-y-4 border-t border-line pt-4 text-sm">
        <div>
          <h4 className="font-medium text-foam">What {who} {p.modelled_on.length > 1 ? "are" : "is"} known for</h4>
          <ul className="mt-1 space-y-1 text-mist">
            {p.expertise.map((e) => (
              <li key={e.id}>
                <span className="text-foam">{e.label}.</span> {e.detail}
                <Source url={e.source} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-medium text-foam">How {p.name} decides</h4>
          <ul className="mt-1 space-y-1 text-mist">
            {p.styles.map((s) => (
              <li key={s.id}>
                <span className="text-foam">{s.label}.</span> {s.decides_by} <span className="text-foam">Avoids:</span> {s.wont_fund}
                <Source url={s.source} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-medium text-foam">Deals on the public record</h4>
          <ul className="mt-1 space-y-2 text-mist">
            {p.deals.map((d) => (
              <li key={d.id}>
                <span className="text-foam">
                  {d.label} <span className="dt-num">({d.when}; {DEAL_STANCE_WORDS[d.stance]})</span>.
                </span>{" "}
                {d.product} {d.what_happened} <span className="text-foam">Our reading:</span> {d.lesson}
                <Source url={d.source} also={d.also_source} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-medium text-foam">What {p.name} marks down</h4>
          <ul className="mt-1 space-y-1 text-mist">
            {p.pet_hates.map((h) => (
              <li key={h.id}>
                <span className="text-foam">{h.label}.</span> {h.detail}
                <Source url={h.source} />
              </li>
            ))}
          </ul>
        </div>
        {p.clashes.length > 0 && (
          <div>
            <h4 className="font-medium text-foam">Usually disagrees with</h4>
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

/** The sourced record behind each Shark and the three lenses, folded away until asked for. */
export function PanelRecord() {
  const personas = allPersonas();
  const stats = graphStats();
  const book = caseStats();
  return (
    <details className="rounded-xl border border-line bg-navy p-6">
      <summary className="cursor-pointer text-xl font-semibold text-foam">How the Sharks judge, and the record behind each one</summary>
      <div className="mt-6 space-y-6">
        <div className="space-y-3">
          <h3 className="text-lg">Three lenses, {TOTAL_MAX} points</h3>
          <ul className="workspace-stack grid gap-4 md:grid-cols-3">
            {LENS_FRAMEWORKS.map((l) => (
              <li key={l.id} className="rounded-xl bg-ocean p-4 text-sm">
                <p className="font-semibold text-foam">{l.label}</p>
                <p className="mt-1 text-mist-hi">{l.gloss}</p>
                <ul className="mt-2 space-y-1 text-mist-hi">
                  <li><span className="dt-num text-foam">1–2</span> {l.anchors.low}</li>
                  <li><span className="dt-num text-foam">5</span> {l.anchors.mid}</li>
                  <li><span className="dt-num text-foam">9–10</span> {l.anchors.high}</li>
                </ul>
              </li>
            ))}
          </ul>
          <p className="text-sm text-mist">
            Each Shark scores every idea from 1 to 10 on each lens and is decisive on its own: Parks and Sparks on desirability, Bucks on viability, Snarks on feasibility. Snarks also takes up to 10 points off anything close to the obvious answer, using the measured novelty index. {FRAMEWORK_SOURCES.design_thinking}
          </p>
        </div>
        <div className="space-y-3">
          <h3 className="text-lg">The record behind each Shark</h3>
          <p className="text-sm text-mist">
            Each Shark&apos;s style is loaded from a knowledge graph of <span className="dt-num text-foam">{stats.nodes}</span> entries ({stats.byType.past_deal} deals, {stats.byType.investment_style} ways of deciding, {stats.byType.expertise} areas of expertise, {stats.byType.pet_hate} pet hates), paraphrased from{" "}
            <span className="dt-num text-foam">{stats.sources}</span> published pages read on {stats.researched}. Each entry links to its source. The reading after each deal is ours, not the investor&apos;s. {SHARK_DISCLAIMER}
          </p>
          <p className="text-sm text-mist">
            Each Shark also judges by a case book: <span className="dt-num text-foam">{book.cases}</span> real, publicly reported pitch decisions and <span className="dt-num text-foam">{book.rules}</span> judging rules read from them, linked to{" "}
            <span className="dt-num text-foam">{book.sources}</span> published pages. Open a Shark&apos;s record on its tile or under its verdict to see the rules and the cases.
          </p>
          <div className="space-y-3">
            {personas.map((p) => (
              <Record key={p.id} p={p} />
            ))}
          </div>
        </div>
      </div>
    </details>
  );
}

/** Before the first verdict: the introduction, with the Contrarian emerging, then the record folded away. */
export default function MeetThePanel() {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">Meet the Sharks</h2>
        <p className="mt-1 text-mist">Four cartoon judges score every idea you kept. Three of them are waiting. The fourth turns up whether you invite it or not.</p>
      </div>
      <SharkIntro />
      <PanelRecord />
    </section>
  );
}
