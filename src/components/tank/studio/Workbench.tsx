"use client";
// The column beside the viewer for one built model, in tabs: the design scores, the parts, the
// printability report in words with "refine", and the downloads. The sliders (with a live
// preview) open as a popup over the viewer: "Adjust the design dimensions" (rendered into
// `dimsHost`, a spot inside the viewer, so the slider state stays here with the rest).
// The parent gives this component a new `key` whenever the saved model changes, so its state
// (the slider positions) always starts from what is saved.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Download, SlidersHorizontal, TriangleAlert, X } from "lucide-react";
import { clampValues, defaultValues, fmt } from "@/lib/tank/shape";
import { providerInfo, type CadBuild, type Idea, type Model3D, type PrintReport, type TankSession } from "@/lib/tank/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Slider } from "@/components/ui/slider";
import { EASE } from "@/components/ui/motion";
import { Ping } from "@/components/ui/sonar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTank } from "../TankProvider";
import { decodeBase64, loadMesh } from "../three/meshes";
import { EngineOffError, fetchBuild, fileSlug, saveFile, sizeText } from "./files";

const ENGINE_OFF_WORDS = "The 3D engine is not running.";

/** How the program was obtained, in words. */
export function sourceWords(m: Model3D): string {
  const who = m.provider ? `${providerInfo(m.provider).label}${m.model ? ` (${m.model})` : ""}` : m.model || "a model";
  const tries = m.attempts > 1 ? `, ${m.attempts} attempts` : "";
  if (m.source === "model") return `Written by ${who}${tries}.`;
  if (m.source === "repaired") return `Written by ${who} and repaired after feedback from the 3D engine${tries}.`;
  if (m.source === "fallback") return "A simplified form: the model's own shape could not be built, so this is a plain stand-in sized from the idea.";
  return "A scripted sample (this is a demo run, so no model was asked).";
}

const sameValues = (a: Record<string, number>, b: Record<string, number>) => Object.keys(a).every((k) => Math.abs(a[k] - (b[k] ?? NaN)) < 1e-6);

function CheckRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-3">
      {ok ? <Check className="mt-0.5 size-5 shrink-0 text-foam" aria-hidden /> : <X className="mt-0.5 size-5 shrink-0 text-coral" aria-hidden />}
      <span>
        <span className="block font-medium text-foam">
          {label}
          <span className="sr-only">: {ok ? "pass" : "fail"}</span>
        </span>
        <span className={ok ? "text-sm text-mist" : "text-sm text-coral"}>{detail}</span>
      </span>
    </li>
  );
}

export function PrintabilityChecks({ report }: { report: PrintReport }) {
  return (
    <ul className="grid gap-4">
      <CheckRow ok={report.components === 1} label="One solid piece" detail={report.components === 1 ? "Every part is joined." : `${report.components} separate pieces: parts must overlap to fuse.`} />
      <CheckRow ok={report.watertight} label="Watertight" detail={report.watertight ? "A closed surface, so a slicer can tell inside from outside." : "The surface has gaps, so a slicer cannot tell inside from outside."} />
      <CheckRow ok={report.fits_bed} label="Fits a 220 × 220 × 250 mm printer" detail={`It measures ${sizeText(report)}.`} />
      <CheckRow ok={report.footprint_mm2 >= 60} label="Stands flat on the bed" detail={`${fmt(Math.round(report.footprint_mm2))} mm² touches the bed${report.footprint_mm2 >= 60 ? "." : "; it needs at least 60 mm² to stick."}`} />
    </ul>
  );
}

export type WorkbenchTab = "scores" | "parts" | "print" | "files";

export default function Workbench({
  idea,
  model,
  session,
  engine,
  preview,
  onPreview,
  onEngine,
  parts,
  scores,
  tab,
  onTab,
  dimsHost,
  dimsOpen,
  onDimsOpen,
  onDirty,
  onPhoneClose,
}: {
  /** Phone app only: the tools are a bottom sheet, and this closes it. */
  onPhoneClose?: () => void;
  idea: Idea;
  model: Model3D;
  session: TankSession;
  engine: boolean | null;
  preview: CadBuild | null;
  parts?: React.ReactNode;
  scores?: React.ReactNode;
  onPreview: (build: CadBuild | null, values?: Record<string, number>) => void;
  onEngine: (on: boolean) => void;
  tab: WorkbenchTab;
  onTab: (tab: WorkbenchTab) => void;
  /** Where in the viewer the dimensions popup and its button go. */
  dimsHost: HTMLElement | null;
  dimsOpen: boolean;
  onDimsOpen: (open: boolean) => void;
  /** Told whether the sliders hold unsaved changes, so the summary above the viewer can say so. */
  onDirty?: (dirty: boolean) => void;
}) {
  const { call, busy } = useTank();
  const still = !!useReducedMotion();
  const program = model.program;
  const saved = clampValues(program, model.values);
  const [draft, setDraft] = useState(saved);
  const [building, setBuilding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = useRef(0);
  const off = engine === false;
  const dirty = !sameValues(draft, saved);
  const saving = busy(`cad:save:${idea.id}`);
  const refining = busy(`cad:refine:${idea.id}`);
  const report = (dirty ? preview?.report : null) ?? model.report;
  const stale = dirty && !preview; // the sliders moved but the preview has not arrived (or failed)

  useEffect(() => {
    onDirty?.(dirty);
  }, [dirty, onDirty]);
  useEffect(() => () => onDirty?.(false), [onDirty]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      run.current++; // ignore any preview that is still on its way
    },
    [],
  );

  // Rebuild the preview shortly after the last slider move. Nothing is saved here.
  function schedule(values: Record<string, number>) {
    if (timer.current) clearTimeout(timer.current);
    const mine = ++run.current;
    if (sameValues(values, saved)) {
      onPreview(null);
      setProblem(null);
      setBuilding(false);
      return;
    }
    setBuilding(true);
    timer.current = setTimeout(async () => {
      try {
        const build = await fetchBuild(program, values);
        if (mine !== run.current) return;
        onPreview(build, values);
        setProblem(null);
        onEngine(true);
      } catch (e) {
        if (mine !== run.current) return;
        onPreview(null);
        if (e instanceof EngineOffError) onEngine(false);
        setProblem(e instanceof EngineOffError ? `${ENGINE_OFF_WORDS} The preview cannot be rebuilt.` : `These dimensions cannot be built: ${(e as Error).message}`);
      } finally {
        if (mine === run.current) setBuilding(false);
      }
    }, 150);
  }
  function move(key: string, value: number) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    schedule(next);
  }
  function reset() {
    const next = defaultValues(program);
    setDraft(next);
    schedule(next);
  }
  const save = () => call("cad", { action: "set_values", ideaId: idea.id, values: draft }, { key: `cad:save:${idea.id}` }).catch(() => {});
  const refine = () =>
    call("cad", { action: "refine", ideaId: idea.id, note }, { key: `cad:refine:${idea.id}` })
      .then(() => setNote(""))
      .catch(() => {});

  async function download(kind: "stl" | "scad") {
    setFileProblem(null);
    const name = fileSlug(idea.name);
    try {
      if (kind === "stl" && !dirty && model.hash) return saveFile(`${name}.stl`, await loadMesh(model.hash), "model/stl");
      const build = dirty && preview ? preview : await fetchBuild(program, dirty ? draft : saved);
      if (kind === "stl") saveFile(`${name}.stl`, decodeBase64(build.stl_b64), "model/stl");
      else saveFile(`${name}.scad`, build.scad, "text/plain");
    } catch (e) {
      setFileProblem((e as Error).message);
    }
  }

  const lastRefine = [...session.events].reverse().find((e) => e.type === "cad_refined" && (e.detail as { idea_id?: string } | undefined)?.idea_id === idea.id);
  const refineMessage = (lastRefine?.detail as { message?: string } | undefined)?.message;
  const atDefaults = sameValues(draft, defaultValues(program));


  const dims = dimsHost
    ? createPortal(
        <>
          <AnimatePresence>
            {dimsOpen && (
              <motion.section
                key="dims"
                aria-label="Adjust the design dimensions"
                initial={still ? false : { opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={still ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
                transition={{ duration: 0.25, ease: EASE }}
                style={{ transformOrigin: "bottom left" }}
                className="absolute bottom-14 left-2 z-20 max-h-[calc(100%-8rem)] w-[min(340px,calc(100%-16px))] overflow-y-auto rounded-xl border border-line bg-navy/95 p-4 shadow-lg backdrop-blur"
              >
                <button type="button" onClick={() => onDimsOpen(false)} aria-label="Close the dimensions" className="absolute top-2 right-2 grid size-8 place-items-center rounded-md text-mist hover:bg-ocean hover:text-foam">
                  <X className="size-4" aria-hidden />
                </button>
                <PanelLabel>Dimensions</PanelLabel>
                <p className="mt-2 text-sm text-mist">Move a slider and the model is rebuilt. Nothing is saved until you say so.</p>
                <div className="mt-4 space-y-3">
                  {program.params.map((p) => {
                    const id = `dim-${idea.id}-${p.key}`;
                    return (
                      <div key={p.key} role="group" aria-labelledby={id}>
                        <div className="flex items-baseline justify-between gap-3">
                          <Label id={id} className="text-sm">
                            {p.label}
                          </Label>
                          <span className="dt-num shrink-0 text-sm text-foam">
                            {fmt(draft[p.key])}
                            {!p.label.includes("%") && <span className="text-mist"> mm</span>}
                          </span>
                        </div>
                        <Slider aria-label={p.label} min={p.min} max={p.max} step={p.step} value={[draft[p.key]]} onValueChange={([v]) => move(p.key, v)} disabled={off} />
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 min-h-10 text-sm" role="status" aria-live="polite">
                  {problem ? <span className="text-coral">{problem}</span> : building ? <span className="text-mist">Rebuilding the preview…</span> : dirty ? <span className="text-mist">This is a preview. It is not saved yet.</span> : <span className="text-mist">These dimensions are saved.</span>}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button variant={dirty ? "primary" : "secondary"} onClick={save} disabled={!dirty || saving || building || !!problem || off}>
                    {saving ? <Ping /> : null}
                    Save these dimensions
                  </Button>
                  <Button variant="ghost" onClick={reset} disabled={atDefaults || off}>
                    Reset
                  </Button>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
          <Button size="sm" variant={dimsOpen ? "primary" : "secondary"} aria-expanded={dimsOpen} onClick={() => onDimsOpen(!dimsOpen)} className="absolute bottom-2 left-2">
            <SlidersHorizontal aria-hidden />
            {dimsOpen ? "Close dimensions" : "Adjust the design dimensions"}
            {dirty && !dimsOpen && <span aria-label="unsaved changes" className="size-2 rounded-full bg-coral" />}
          </Button>
        </>,
        dimsHost,
      )
    : null;

  return (
    // The score action stays visible beside the viewer on desktop.
    <div id="model-tools" className="min-w-0 scroll-mt-28 lg:col-start-3 lg:row-start-1">
      {dims}
      {onPhoneClose && (
        <div className="phone-app-only phone-tools-head">
          <span className="phone-tools-handle" aria-hidden />
          <button type="button" onClick={onPhoneClose} aria-label="Close design tools" className="grid size-12 place-items-center rounded-lg text-mist hover:bg-ocean hover:text-foam">
            <X className="size-5" aria-hidden />
          </button>
        </div>
      )}
      <section aria-labelledby="design-review-title" className="rounded-xl border border-line bg-navy p-4">
        <h2 id="design-review-title" className="font-semibold text-foam">AI design review</h2>
      <Tabs className="mt-3" value={tab} onValueChange={(v) => onTab(v as WorkbenchTab)}>
        <TabsList aria-label="About this model" className="gap-0">
          <TabsTrigger value="scores" className="px-3 text-sm">
            Review
          </TabsTrigger>
          <TabsTrigger value="parts" className="px-3 text-sm">
            Parts
          </TabsTrigger>
          <TabsTrigger value="print" className="px-3 text-sm">
            Print check
            {report && !report.printable && <span aria-label="needs work" className="size-2 rounded-full bg-coral" />}
          </TabsTrigger>
          <TabsTrigger value="files" className="px-3 text-sm">
            Files
          </TabsTrigger>
        </TabsList>
        <TabsContent value="scores" className="pt-4">
          {scores}
        </TabsContent>
        <TabsContent value="parts" className="pt-4">
          {parts}
        </TabsContent>
        <TabsContent value="print" className="pt-4">
          <Panel tone="solid">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PanelLabel>Printability</PanelLabel>
          {report ? (
            report.printable ? (
              <Badge tone="outline">
                <Check className="size-3.5" aria-hidden />
                Printable as it is
              </Badge>
            ) : (
              <Badge tone="coral">
                <TriangleAlert className="size-3.5" aria-hidden />
                Needs work
              </Badge>
            )
          ) : null}
        </div>
        {report ? (
          <>
            <div className="mt-4">
              <PrintabilityChecks report={report} />
            </div>
            {report.warnings.length > 0 && (
              <ul className="mt-4 space-y-2">
                {report.warnings.map((w) => (
                  <li key={w} className="flex items-start gap-3 rounded-xl border border-coral/40 bg-coral-soft px-3 py-2 text-sm text-foam">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-coral" aria-hidden />
                    {w}
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              {[
                ["Size", sizeText(report)],
                ["Volume", `${fmt(report.volume_cm3)} cm³`],
                ["Estimated weight", `${fmt(report.est_grams)} g of PLA`],
                ["Overhang", `${fmt(report.overhang_pct)}% of the surface`],
                ["Triangles", report.triangles.toLocaleString("en")],
                ["Sliders", String(program.params.length)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-mist">{k}</dt>
                  <dd className="dt-num mt-0.5 text-foam">{v}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="mt-4 text-sm text-mist">{model.error ?? "This model has not been built yet."}</p>
        )}
        <div className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
          <p>
            <span className="text-mist">How this model was made. </span>
            <span className="text-foam">{sourceWords(model)}</span>
          </p>
          {program.notes && (
            <p>
              <span className="text-mist">Print notes. </span>
              <span className="text-foam">{program.notes}</span>
            </p>
          )}
        </div>

        <div className="mt-6 border-t border-line pt-4">
          <Label htmlFor={`refine-${idea.id}`} className="text-sm">
            Refine the model
          </Label>
          <p className="mt-1 text-sm text-mist">The model is rewritten using the report above. Add a note if you want something changed (optional).</p>
          <Textarea id={`refine-${idea.id}`} rows={2} className="mt-3" value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="For example: a wider base, thicker walls" disabled={off || refining} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button onClick={refine} disabled={off || refining || dirty}>
              {refining ? <Ping /> : null}
              {refining ? "Refining…" : "Refine the model"}
            </Button>
            {dirty && <span className="text-sm text-mist">Save or reset the dimensions first.</span>}
          </div>
          {refineMessage && !refining && (
            <p className="mt-3 text-sm text-mist" role="status">
              <span className="text-foam">Last refine. </span>
              {refineMessage}
            </p>
          )}
        </div>
          </Panel>
        </TabsContent>
        <TabsContent value="files" className="pt-4">
          <Panel tone="solid">
          <PanelLabel>Downloads</PanelLabel>
          <p className="mt-2 text-sm text-mist">For the dimensions shown. STL is the mesh a slicer prints; the .scad file is the same model as OpenSCAD source, with the sliders.</p>
          <div className="mt-4 flex flex-col gap-3">
            <Button onClick={() => download("stl")} disabled={stale}>
              <Download aria-hidden />
              STL for printing
            </Button>
            <Button onClick={() => download("scad")} disabled={stale}>
              <Download aria-hidden />
              OpenSCAD source
            </Button>
          </div>
          {fileProblem && <p className="mt-3 text-sm text-coral">{fileProblem}</p>}
          </Panel>
        </TabsContent>
      </Tabs>
      </section>
    </div>
  );
}
