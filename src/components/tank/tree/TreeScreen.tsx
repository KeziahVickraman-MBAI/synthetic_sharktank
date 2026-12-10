"use client";
// Stage 3b: the Idea Tree. Human and AI take turns, and every branch shows who drove it.
// Seeds sit along the bottom; select any idea to iterate, mutate, merge, prune or shortlist it;
// step back through the tree's history; export it as an image and as JSON.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileJson, ImageDown, Minus, Plus, Scan, Sprout } from "lucide-react";
import { lockReason, stagePath } from "@/lib/tank/flow";
import { DRIVER_LABEL, OP_LABEL } from "@/lib/tank/ideas";
import { buildTreeExport, closedIdeas, layoutTree, prunedBelow, treeGraph, treeOutline, treeStats, type OutlineItem } from "@/lib/tank/treeLayout";
import { PROVIDER_IDS, providerInfo, type Driver, type Idea, type ProviderId, type Provocation } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import { getThumbDataUrl } from "@/components/tank/three/thumbs";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Ping, Sonar } from "@/components/ui/sonar";
import { IterateDialog, MergeDialog, type IterateRequest } from "./dialogs";
import { buildTreeSvg, download, readPalette, svgToPng } from "./exportTree";
import NodePanel from "./NodePanel";
import TreeCanvas, { DRIVER_ICON } from "./TreeCanvas";

interface Pending {
  key: string;
  parents: string[];
  providers: ProviderId[];
  text: string;
}

/** The driver in the middle of a sentence: lower case, but "AI" stays "AI". */
const driverWords = (d: Driver) => (d === "model" ? DRIVER_LABEL[d] : DRIVER_LABEL[d].toLowerCase());
const message = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

function Outline({ items, ideas, index, onSelect }: { items: OutlineItem[]; ideas: Record<string, Idea>; index: (id: string) => number | undefined; onSelect: (id: string) => void }) {
  return (
    <ul className="space-y-1 pl-5">
      {items.map((it) => {
        const idea = ideas[it.id];
        if (!idea) return null;
        const n = index(it.id);
        return (
          <li key={it.id} className="list-disc text-sm text-mist-hi">
            <button type="button" className="font-semibold text-foam underline-offset-4 hover:underline" onClick={() => onSelect(it.id)}>
              {idea.name}
            </button>
            {`: novelty ${n === undefined ? "not measured" : Math.round(n)}, ${driverWords(idea.driver)} (${providerInfo(idea.provider).label})`}
            {it.blendedWith.length > 0 && `, blended with ${it.blendedWith.map((id) => ideas[id]?.name).join(", ")}`}
            {it.blendedInto.length > 0 && `, also blended into ${it.blendedInto.map((id) => ideas[id]?.name).join(", ")}`}
            {idea.shortlisted && ", shortlisted"}
            {idea.pruned && ", pruned"}
            {it.children.length > 0 && <Outline items={it.children} ideas={ideas} index={index} onSelect={onSelect} />}
          </li>
        );
      })}
    </ul>
  );
}

export default function TreeScreen() {
  const { session, status, act, call, busy } = useTank();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [iterating, setIterating] = useState(false);
  const [merging, setMerging] = useState<{ id: string; other: string | null } | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<number | null>(null); // null = now
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // ---------- the tree, now or at an earlier step ----------
  const planted = useMemo(() => session.ideas.filter((i) => i.planted), [session.ideas]);
  const graph = useMemo(() => treeGraph(planted), [planted]);
  const history = useMemo(() => graph.order.filter((id) => graph.depth[id] > 0), [graph]);
  const at = step === null ? history.length : Math.min(step, history.length);
  const rewound = at < history.length;
  const shown = useMemo(() => {
    if (!rewound) return planted;
    const keep = new Set(history.slice(0, at));
    return planted.filter((i) => graph.depth[i.id] === 0 || keep.has(i.id));
  }, [planted, graph, history, at, rewound]);
  const ideas = useMemo(() => Object.fromEntries(shown.map((i) => [i.id, i])), [shown]);
  const closed = useMemo(() => closedIdeas(shown), [shown]);
  const stats = useMemo(() => treeStats(shown), [shown]);
  const ghosts = useMemo(() => {
    const out: Record<string, ProviderId> = {};
    if (!rewound) for (const p of pending) for (const lane of p.providers) out[`growing:${p.key}:${lane}`] = lane;
    return out;
  }, [pending, rewound]);
  const layout = useMemo(() => {
    const growing = rewound ? [] : pending.flatMap((p) => p.providers.map((lane) => ({ id: `growing:${p.key}:${lane}`, parents: p.parents, created_at: "9999" })));
    return layoutTree([...shown, ...growing]);
  }, [shown, pending, rewound]);

  // Open with the whole tree in view; after that the zoom is the user's.
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !scroller.current || !layout.width) return;
    fitted.current = true;
    setZoom(Math.max(0.3, Math.min(1, (scroller.current.clientWidth - 2) / layout.width)));
  }, [layout.width]);

  const points = session.novelty?.points;
  const selected = (selectedId && ideas[selectedId]) || null;
  const shortlistCount = session.ideas.filter((i) => i.shortlisted).length;
  const usable: ProviderId[] = session.mode === "demo" ? PROVIDER_IDS : (status?.providers.filter((p) => p.live).map((p) => p.id) ?? []);
  const laneFor = (idea: Idea): ProviderId[] => (usable.includes(idea.provider) ? [idea.provider] : usable.slice(0, 1));
  const cards = useMemo(() => {
    const all: Provocation[] = [...(session.brief?.provocation ? [session.brief.provocation] : []), ...session.play.cards];
    return all.filter((c, i) => all.findIndex((x) => x.id === c.id) === i);
  }, [session.brief, session.play.cards]);

  // Seeds are at the foot of the tree: start there when the tree is taller than the view.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [layout.rows]);

  // ---------- actions ----------
  async function growBranch(body: Record<string, unknown>, parents: string[], providers: ProviderId[], text: string) {
    const key = Date.now().toString(36);
    const before = new Set(session.ideas.map((i) => i.id));
    setError(null);
    setStep(null);
    setPending((p) => [...p, { key, parents, providers: providers.length ? providers : ["claude"], text }]);
    try {
      const s = await call("tree", body, { key: `tree:grow:${key}`, quiet: true });
      const fresh = s.ideas.find((i) => i.planted && !before.has(i.id) && i.op !== "generate");
      if (fresh) setSelectedId(fresh.id);
    } catch (e) {
      setError(message(e));
    } finally {
      setPending((p) => p.filter((x) => x.key !== key));
    }
  }

  async function quick(work: () => Promise<unknown>) {
    setError(null);
    setWorking(true);
    try {
      await work();
    } catch (e) {
      setError(message(e));
    } finally {
      setWorking(false);
    }
  }

  const who = (lanes: ProviderId[]) => lanes.map((l) => providerInfo(l).label).join(" and ");
  const iterate = (idea: Idea, req: IterateRequest) => {
    setIterating(false);
    void growBranch({ action: "iterate", ideaId: idea.id, instruction: req.instruction, card: req.card, providers: req.providers }, [idea.id], req.providers, `${who(req.providers)} ${req.providers.length > 1 ? "are each growing a branch" : "is growing a branch"} from ${idea.name}.`);
  };
  const mutate = (idea: Idea) => {
    const lanes = laneFor(idea);
    void growBranch({ action: "mutate", ideaId: idea.id, providers: lanes.length ? lanes : undefined }, [idea.id], lanes, `${who(lanes) || "A model"} is growing a wild twist on ${idea.name}.`);
  };
  const merge = (idea: Idea, otherId: string, note: string) => {
    setMerging(null);
    const lanes = laneFor(idea);
    void growBranch({ action: "merge", ideaId: idea.id, otherId, note: note || undefined, provider: lanes[0] }, [idea.id, otherId], lanes, `${who(lanes) || "A model"} is blending ${idea.name} with ${ideas[otherId]?.name ?? "the other idea"}.`);
  };
  const prune = (idea: Idea) => void quick(() => act("prune", { ideaId: idea.id, on: true }, { quiet: true }));
  const restore = (idea: Idea) =>
    void quick(async () => {
      for (const id of prunedBelow(shown, idea.id)) await act("prune", { ideaId: id, on: false }, { quiet: true });
    });
  const shortlist = (idea: Idea, on: boolean) => void quick(() => act("shortlist", { ideaId: idea.id, on }, { quiet: true }));

  async function exportImage() {
    setExporting(true);
    setError(null);
    try {
      const thumbs: Record<string, string> = {};
      await Promise.all(
        shown.map(async (i) => {
          const url = i.model3d?.hash ? await getThumbDataUrl(i.model3d.hash, 112).catch(() => null) : null;
          if (url) thumbs[i.id] = url;
        }),
      );
      const palette = readPalette();
      const subtitle = [session.brief?.provocation ? `Rule broken: ${session.brief.provocation.title}` : "", session.brief?.persona ? `Persona: ${session.brief.persona.name}` : "", "Outlined ideas are far from the average. The number is the novelty index out of 100."].filter(Boolean).join("   ·   ");
      const footer = `${stats.total} ideas · ${stats.byDriver.human} human edit · ${stats.byDriver.model} AI model · ${stats.byDriver.rulebreak} rule-break card · ${session.mode === "demo" ? "demo run (scripted sample output) · " : ""}${session.id} · ${new Date().toISOString().slice(0, 10)}`;
      const { svg, width, height } = buildTreeSvg({ layout: layoutTree(shown), ideas: shown, points, closed, thumbs, palette, title: session.brief?.challenge ?? "Idea tree", subtitle, footer });
      try {
        download(await svgToPng(svg, width, height, palette.page), `idea-tree-${session.id}.png`);
      } catch {
        // The picture is still useful as a vector file when the browser cannot rasterise it.
        download(new Blob([svg], { type: "image/svg+xml" }), `idea-tree-${session.id}.svg`);
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setExporting(false);
    }
  }
  const exportJson = () => download(new Blob([JSON.stringify(buildTreeExport(session, new Date().toISOString()), null, 2)], { type: "application/json" }), `idea-tree-${session.id}.json`);

  // ---------- nothing planted yet ----------
  if (!planted.length) {
    const locked = lockReason("tree", session);
    return (
      <div className="space-y-10">
        <StageHeader stage="tree" />
        <Panel tone="solid" className="text-center">
          {locked ? (
            <>
              <p className="text-foam">{locked}</p>
              <Button asChild variant="primary" className="mt-4">
                <Link href={stagePath(session.id, "generate")}>Go to Generate</Link>
              </Button>
            </>
          ) : (
            <>
              <Sonar label="Planting your first three ideas" detail="The most novel idea from each model becomes a seed." />
              <Button variant="primary" disabled={busy("tree:seed")} onClick={() => void quick(() => call("tree", { action: "seed" }, { quiet: true }))}>
                <Sprout aria-hidden />
                Plant the seeds
              </Button>
              {error && (
                <p role="alert" className="mt-4 text-sm text-coral">
                  {error}
                </p>
              )}
            </>
          )}
        </Panel>
        <StageNext from="tree" />
      </div>
    );
  }

  const stepIdea = at > 0 ? session.ideas.find((i) => i.id === history[at - 1]) : null;
  const drivers: Driver[] = ["human", "model", "rulebreak"];

  return (
    <div className="space-y-8">
      <StageHeader stage="tree" intro="Seeds sit along the bottom. Select an idea to grow a branch from it, or drag one idea onto another to merge them.">
        <Button onClick={() => void exportImage()} disabled={exporting}>
          <ImageDown aria-hidden />
          {exporting ? "Drawing…" : "Export image"}
        </Button>
        <Button onClick={exportJson}>
          <FileJson aria-hidden />
          Export JSON
        </Button>
      </StageHeader>

      {/* Readout: what is in the tree and who drove it. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-mist-hi">
        <span>
          <span className="dt-num font-semibold text-foam">{stats.total}</span> ideas in the tree
        </span>
        {drivers.map((d) => {
          const Icon = DRIVER_ICON[d];
          return (
            <span key={d} className="inline-flex items-center gap-1.5">
              <Icon className="size-4" aria-hidden />
              <span className="dt-num font-semibold text-foam">{stats.byDriver[d]}</span> {driverWords(d)}
            </span>
          );
        })}
        <span>
          Shortlist <span className="dt-num font-semibold text-foam">{shortlistCount}</span> of 4
        </span>
        {stats.pruned > 0 && (
          <span>
            <span className="dt-num font-semibold text-foam">{stats.pruned}</span> pruned
          </span>
        )}
      </div>

      {/* Rewind: the tree as it was after each step. View only. */}
      {history.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-navy px-4 py-2">
          <span className="dt-label">History</span>
          <Button size="sm" variant="ghost" disabled={at === 0} onClick={() => setStep(at - 1)} aria-label="One step back">
            <ChevronLeft aria-hidden />
          </Button>
          <input type="range" min={0} max={history.length} value={at} onChange={(e) => setStep(Number(e.target.value) >= history.length ? null : Number(e.target.value))} aria-label="Step through the tree's history" className="w-40 accent-foam" />
          <Button size="sm" variant="ghost" disabled={!rewound} onClick={() => setStep(at + 1 >= history.length ? null : at + 1)} aria-label="One step forward">
            <ChevronRight aria-hidden />
          </Button>
          <span className="text-sm text-mist-hi" aria-live="polite">
            <span className="dt-num text-foam">
              Step {at} of {history.length}
            </span>
            {stepIdea ? `: ${OP_LABEL[stepIdea.op].toLowerCase()} ${stepIdea.name} (${driverWords(stepIdea.driver)})` : ": the seeds"}
          </span>
          {rewound && (
            <Button size="sm" variant="primary" className="ml-auto" onClick={() => setStep(null)}>
              Back to now
            </Button>
          )}
        </div>
      )}

      {pending.map((p) => (
        <p key={p.key} role="status" className="flex items-center gap-2 text-sm text-foam">
          <Ping /> {p.text}
        </p>
      ))}
      {error && !selected && (
        <p role="alert" className="rounded-lg border border-coral/50 bg-coral-soft px-3 py-2 text-sm text-foam">
          {error}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-end gap-1">
            <span className="dt-num mr-2 text-xs text-mist">{Math.round(zoom * 100)}%</span>
            <Button size="sm" variant="ghost" onClick={() => setZoom((z) => Math.max(0.3, Math.round((z - 0.1) * 10) / 10))} aria-label="Zoom out">
              <Minus aria-hidden />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))} aria-label="Zoom in">
              <Plus aria-hidden />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setZoom(Math.max(0.3, Math.min(1, ((scroller.current?.clientWidth ?? layout.width) - 2) / layout.width)))}>
              <Scan aria-hidden />
              Fit
            </Button>
          </div>
          <div
            ref={scroller}
            className="max-h-[75vh] overflow-auto rounded-xl border border-line bg-navy"
            role="group"
            aria-label={`Idea tree: ${stats.total} ideas in ${stats.rows} rows, seeds at the bottom. Delete prunes the idea in focus.`}
            onKeyDown={(e) => {
              if (rewound || (e.key !== "Delete" && e.key !== "Backspace")) return;
              const id = (e.target as HTMLElement).closest<HTMLElement>("[data-node-id]")?.dataset.nodeId;
              const idea = id ? ideas[id] : null;
              if (!idea) return;
              e.preventDefault();
              setSelectedId(idea.id);
              if (closed.has(idea.id)) restore(idea);
              else prune(idea);
            }}
          >
            <div className="mx-auto" style={{ width: layout.width * zoom, height: layout.height * zoom }}>
              <TreeCanvas
                layout={layout}
                ideas={ideas}
                points={points}
                closed={closed}
                ghosts={ghosts}
                selectedId={selected?.id ?? null}
                zoom={zoom}
                readOnly={rewound}
                onSelect={(id) => {
                  setError(null);
                  setSelectedId(id);
                }}
                onMerge={(id, other) => {
                  setSelectedId(id);
                  setMerging({ id, other });
                }}
              />
            </div>
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-mist-hi">Outline: the tree as a list</summary>
            <div className="mt-2">
              <Outline items={treeOutline(shown)} ideas={ideas} index={(id) => points?.[id]?.index} onSelect={setSelectedId} />
            </div>
          </details>
        </div>

        {selected ? (
          <NodePanel
            idea={selected}
            point={points?.[selected.id]}
            parents={(layout.byId[selected.id]?.parents ?? []).map((id) => ideas[id]).filter(Boolean)}
            grown={(layout.byId[selected.id]?.children ?? []).map((id) => ideas[id]).filter(Boolean)}
            shut={closed.has(selected.id)}
            prunedBy={prunedBelow(shown, selected.id).map((id) => ideas[id]).filter(Boolean)}
            shortlistCount={shortlistCount}
            readOnly={rewound}
            growing={pending.length > 0}
            working={working}
            error={error}
            studioHref={stagePath(session.id, "studio")}
            onSelect={setSelectedId}
            onIterate={() => setIterating(true)}
            onMutate={() => mutate(selected)}
            onMerge={() => setMerging({ id: selected.id, other: null })}
            onPrune={() => prune(selected)}
            onRestore={() => restore(selected)}
            onShortlist={(on) => shortlist(selected, on)}
          />
        ) : (
          <Panel tone="solid">
            <h2 className="text-lg text-foam">Select an idea</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] text-mist-hi">
              <li>Select any idea, however early, to iterate on it, mutate it, prune it or shortlist it. Nothing is ever lost.</li>
              <li>Drag one idea onto another to merge them, or select one and use “Merge with…”.</li>
              <li>An outlined thumbnail is far from the average; a greyed one is close to it. The number is the novelty index out of 100.</li>
              <li>The label under each idea says who drove that branch and which model wrote it.</li>
            </ul>
          </Panel>
        )}
      </div>

      {iterating && selected && <IterateDialog idea={selected} cards={cards} lanes={usable} defaultLanes={laneFor(selected)} onClose={() => setIterating(false)} onSubmit={(req) => iterate(selected, req)} />}
      {merging && ideas[merging.id] && (
        <MergeDialog
          idea={ideas[merging.id]}
          other={merging.other ? (ideas[merging.other] ?? null) : null}
          candidates={shown.filter((i) => i.id !== merging.id && !closed.has(i.id))}
          onClose={() => setMerging(null)}
          onSubmit={(otherId, note) => merge(ideas[merging.id], otherId, note)}
        />
      )}

      <StageNext from="tree" />
    </div>
  );
}
