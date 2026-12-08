"use client";
// Stage 5, Prototype: pick an idea, see its 3D model, tweak the key dimensions with sliders,
// read the printability report, download STL and OpenSCAD, and export the matched pair.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { api } from "@/lib/client";
import { MAX_SHORTLIST, typicalBaseline } from "@/lib/tank/actions";
import { baselineIdeas, ideaById, platformIdeas, shortlist, treeIdeas, type CadBuild, type Idea, type TankSession, type TankStatus } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Ping, Sonar } from "@/components/ui/sonar";
import IdeaThumb from "../IdeaThumb";
import { StageHeader, StageNext } from "../StageHeader";
import { useTank } from "../TankProvider";
import { decodeBase64 } from "../three/meshes";
import Viewer from "../three/Viewer";
import { sizeText } from "./files";
import MatchedPair from "./MatchedPair";
import Workbench from "./Workbench";

/** Is the Python engine up? Starts from the provider's first check, then asks again every few seconds. */
function useEngine(status: TankStatus | null): [boolean | null, (on: boolean) => void] {
  const [polled, setPolled] = useState<boolean | null>(null);
  useEffect(() => {
    let off = false;
    const check = () =>
      api<TankStatus>("/api/tank/status")
        .then((s) => !off && setPolled(!!s.backend))
        .catch(() => {});
    const t = setInterval(check, 8000);
    return () => {
      off = true;
      clearInterval(t);
    };
  }, []);
  return [polled ?? (status ? !!status.backend : null), setPolled];
}

const indexOf = (s: TankSession, idea: Idea) => s.novelty?.points[idea.id]?.index ?? -1;
const mostNovel = (s: TankSession, list: Idea[]) => [...list].sort((a, b) => indexOf(s, b) - indexOf(s, a))[0] ?? null;

/** The pair to print unless the user picks otherwise. */
function pairDefaults(s: TankSession): { platform: Idea | null; baseline: Idea | null } {
  const isPlatform = (i: Idea | null | undefined): i is Idea => !!i && i.set === "platform";
  const winner = ideaById(s, s.winner?.idea_id);
  const panelTop = s.panel?.ranking.map((r) => ideaById(s, r.idea_id)).find(isPlatform);
  const platform = (isPlatform(winner) ? winner : null) ?? panelTop ?? mostNovel(s, shortlist(s).filter(isPlatform)) ?? mostNovel(s, treeIdeas(s).filter((i) => isPlatform(i) && !i.pruned)) ?? mostNovel(s, platformIdeas(s));
  const chosen = ideaById(s, s.winner?.baseline_id);
  return { platform, baseline: chosen?.set === "baseline" ? chosen : typicalBaseline(s) };
}

function ModelState({ idea, working }: { idea: Idea; working: boolean }) {
  const m = idea.model3d;
  if (m?.report)
    return m.report.printable ? (
      <span className="inline-flex items-center gap-1 text-xs text-mist">
        <Check className="size-3.5" aria-hidden /> Printable
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-xs text-coral">
        <TriangleAlert className="size-3.5" aria-hidden /> Needs work
      </span>
    );
  if (working)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-mist">
        <Ping /> Forming
      </span>
    );
  return <span className={cn("text-xs", m?.error ? "text-coral" : "text-mist")}>{m?.error ? "Not built" : "No model yet"}</span>;
}

function IdeaGroup({ title, hint, ideas, selectedId, onSelect }: { title: string; hint?: string; ideas: Idea[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const { session, busy } = useTank();
  if (!ideas.length && !hint) return null;
  return (
    <section>
      <PanelLabel>{title}</PanelLabel>
      {ideas.length === 0 && <p className="mt-2 text-sm text-mist">{hint}</p>}
      <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {ideas.map((idea) => {
          const on = idea.id === selectedId;
          return (
            <li key={idea.id} className="w-60 shrink-0 lg:w-auto">
              <button type="button" aria-pressed={on} onClick={() => onSelect(idea.id)} className={cn("flex min-h-11 w-full items-center gap-3 rounded-xl border p-2 text-left transition-colors duration-200", on ? "border-cyan bg-cyan-soft" : "border-line bg-navy hover:border-line-strong")}>
                <IdeaThumb idea={idea} size={52} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-foam">{idea.name}</span>
                  <span className="mt-0.5 flex items-center gap-3">
                    <NoveltyBadge index={session.novelty?.points[idea.id]?.index} />
                    <ModelState idea={idea} working={busy(`cad:${idea.id}`)} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function StudioScreen() {
  const { session, status, act, call, busy } = useTank();
  const [engine, setEngine] = useEngine(status);
  const [pick, setPick] = useState<{ platform?: string; baseline?: string }>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ key: string; build: CadBuild } | null>(null);

  const defaults = pairDefaults(session);
  const platform = ideaById(session, pick.platform) ?? defaults.platform;
  const baseline = ideaById(session, pick.baseline) ?? defaults.baseline;
  const short = shortlist(session);
  const others = treeIdeas(session).filter((i) => !i.shortlisted && !i.pruned);
  const beside = baseline && !short.includes(baseline) && !others.includes(baseline) ? [baseline] : [];
  const listed = [...short, ...others, ...beside];
  const selected = listed.find((i) => i.id === chosen) ?? listed[0] ?? null;
  const model = selected?.model3d ?? null;
  const working = !!selected && busy(`cad:${selected.id}`);

  const offered = new Set<string>();
  const platformOptions = [platform, ...short, ...others, ...platformIdeas(session)].filter((i): i is Idea => !!i && i.set === "platform" && !offered.has(i.id) && !!offered.add(i.id));

  // Models the screen needs: write the two of the matched pair if they are missing, and build
  // any listed model that was written while the engine was off, once the engine is back.
  const tried = useRef(new Set<string>());
  useEffect(() => {
    const t = tried.current;
    if (engine === false) for (const k of [...t]) if (k.endsWith(":build")) t.delete(k);
    const ask = (idea: Idea, why: string) => {
      const key = `${idea.id}:${why}`;
      if (t.has(key) || busy(`cad:${idea.id}`)) return;
      t.add(key);
      call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}`, quiet: true }).catch(() => {});
    };
    for (const idea of [platform, baseline]) if (idea && !idea.model3d) ask(idea, "write");
    if (engine) for (const idea of listed) if (idea.model3d && !idea.model3d.report) ask(idea, "build");
  });

  const modelKey = selected && model ? `${selected.id}:${model.updated_at}` : "";
  const live = preview && preview.key === modelKey ? preview.build : null;
  const liveBytes = useMemo(() => (live ? decodeBase64(live.stl_b64) : null), [live]);
  const shown = live?.report ?? model?.report ?? null;
  const description = selected ? `${selected.name}. ${shown ? `${sizeText(shown)}. ${shown.printable ? "Printable as it is." : `Needs work: ${shown.warnings[0] ?? "it fails a printability check."}`}` : "No 3D model yet."}` : "No idea selected.";
  const full = short.length >= MAX_SHORTLIST;
  const build = (idea: Idea) => call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}` }).catch(() => {});

  return (
    <div className="space-y-10">
      <StageHeader stage="studio" intro="Each shortlisted idea becomes a solid you can turn, resize and print. The plain baseline is printed next to it." />

      {engine === false && (
        <Panel tone="solid" role="status" className="flex items-start gap-3 border-coral/50">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-coral" aria-hidden />
          <div>
            <p className="font-medium text-foam">The 3D engine is not running.</p>
            <p className="mt-1 text-sm text-mist">
              Start it with <code className="dt-num text-foam">npm run dev:all</code>. Models that were built earlier still show; the sliders are switched off until the engine is back.
            </p>
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)_300px] lg:items-start">
        {/* ---------- left: what can be prototyped ---------- */}
        <nav aria-label="Ideas to prototype" className="min-w-0 space-y-6 lg:row-span-2">
          <IdeaGroup title={`Shortlist (${short.length} of ${MAX_SHORTLIST})`} hint="Nothing is shortlisted yet. Pick an idea below and add it." ideas={short} selectedId={selected?.id ?? null} onSelect={setChosen} />
          <IdeaGroup title="Other ideas in the tree" ideas={others} selectedId={selected?.id ?? null} onSelect={setChosen} />
          <IdeaGroup title="The baseline to print next to it" ideas={beside} selectedId={selected?.id ?? null} onSelect={setChosen} />
        </nav>

        {/* ---------- centre: the viewer ---------- */}
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          {selected ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-2xl text-foam">{selected.name}</h2>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mist">
                    <span>{selected.set === "baseline" ? "Baseline idea" : "Platform idea"}</span>
                    <span>
                      Novelty <NoveltyBadge index={session.novelty?.points[selected.id]?.index} />
                    </span>
                    {shown && <span className="dt-num">{sizeText(shown)}</span>}
                  </p>
                </div>
                <Button size="sm" onClick={() => act("shortlist", { ideaId: selected.id, on: !selected.shortlisted }).catch(() => {})} disabled={busy("shortlist") || (!selected.shortlisted && full)} title={!selected.shortlisted && full ? `The shortlist holds ${MAX_SHORTLIST} ideas. Remove one first.` : undefined}>
                  {selected.shortlisted ? "Remove from shortlist" : "Shortlist"}
                </Button>
              </div>
              <p className="mt-2 text-sm text-mist">{selected.pitch}</p>
              {model?.hash || liveBytes ? (
                <>
                  <Viewer className="mt-4 h-[320px] sm:h-[460px]" fitKey={selected.id} models={[{ id: selected.id, hash: model?.hash, stl: liveBytes, tone: selected.set === "baseline" ? "baseline" : "platform" }]} description={description} />
                  <p className="mt-2 text-sm text-mist">Drag to turn, scroll to zoom, right-drag to pan. With the view in focus, the arrow keys turn it and + and - zoom. The grid is a 220 mm print bed.</p>
                </>
              ) : (
                <Panel tone="inset" className="mt-4 grid min-h-[320px] place-items-center text-center">
                  {working ? (
                    <Sonar label="Writing the shape program and building the solid" detail={session.mode === "live" ? "A model writes the shape; this can take a minute." : undefined} />
                  ) : (
                    <div className="max-w-sm">
                      <p className="font-medium text-foam">{model ? "This model has not been built yet." : "No 3D model yet."}</p>
                      <p className="mt-2 text-sm text-mist">{model?.error ?? "A model writes a small shape program for this idea, and the 3D engine builds and checks it."}</p>
                      <Button variant="primary" className="mt-4" onClick={() => build(selected)} disabled={!!model && engine === false}>
                        {model ? "Build it now" : "Build the 3D model"}
                      </Button>
                    </div>
                  )}
                </Panel>
              )}
            </>
          ) : (
            <Panel tone="inset">
              <p className="font-medium text-foam">No ideas to prototype yet.</p>
              <p className="mt-1 text-sm text-mist">Generate ideas, then shortlist one in the Idea Tree or on the Divergence map.</p>
            </Panel>
          )}
        </div>

        {selected && model && <Workbench key={modelKey} idea={selected} model={model} session={session} engine={engine} preview={live} onPreview={(b) => setPreview(b ? { key: modelKey, build: b } : null)} onEngine={setEngine} />}
      </div>

      <MatchedPair baseline={baseline} platform={platform} baselineOptions={baselineIdeas(session)} platformOptions={platformOptions} onPick={(which, id) => setPick((p) => ({ ...p, [which]: id }))} />

      <StageNext from="studio" />
    </div>
  );
}
