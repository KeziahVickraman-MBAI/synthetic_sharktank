// Downloads for the Prototype stage: file names from the idea's name, the build call that
// returns STL and OpenSCAD for the current dimensions, and the matched pair's README.
import { defaultValues } from "@/lib/tank/shape";
import type { CadBuild, CadParts, Idea, PrintReport, ShapeProgram, TankSession } from "@/lib/tank/types";

/** "Tilt Keel Pot" -> "tilt-keel-pot" */
export const fileSlug = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .slice(0, 60) || "model";

export const sizeText = (r: PrintReport) => `${r.bbox_mm.map((v) => Math.round(v * 10) / 10).join(" × ")} mm`;

export class EngineOffError extends Error {}

/** Build (or fetch from the cache) the mesh, OpenSCAD source and report for a program and slider values. */
export async function fetchBuild(program: ShapeProgram, values?: Record<string, number>, signal?: AbortSignal): Promise<CadBuild> {
  const res = await fetch("/api/tank/cad/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ program, values: values ?? defaultValues(program) }), signal });
  const body = (await res.json().catch(() => null)) as (CadBuild & { error?: string; errors?: string[] }) | null;
  if (res.status === 503) throw new EngineOffError(body?.error ?? "The 3D engine is not running.");
  if (!res.ok || !body || body.error) throw new Error(body?.errors?.[0] ?? body?.error ?? `The model could not be built (${res.status}).`);
  return body;
}

/** The model taken apart for the viewer's product look and break-down (see /api/tank/cad/parts). */
export async function fetchParts(program: ShapeProgram, values: Record<string, number>, signal?: AbortSignal): Promise<CadParts> {
  const res = await fetch("/api/tank/cad/parts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ program, values }), signal });
  const body = (await res.json().catch(() => null)) as (CadParts & { error?: string; errors?: string[] }) | null;
  if (res.status === 503) throw new EngineOffError(body?.error ?? "The 3D engine is not running.");
  if (!res.ok || !body || body.error || !Array.isArray(body.pieces)) throw new Error(body?.errors?.[0] ?? body?.error ?? `The model could not be taken apart (${res.status}).`);
  return body;
}

export function saveFile(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const SOURCE_WORDS = {
  model: "written by a model",
  repaired: "written by a model and repaired after feedback from the 3D engine",
  fallback: "a simplified stand-in form",
  demo: "a scripted sample",
} as const;

function block(role: string, file: string, idea: Idea, build: CadBuild, session: TankSession): string {
  const index = session.novelty?.points[idea.id]?.index;
  const r = build.report;
  return [
    `${role}: ${idea.name}`,
    `  Files: ${file}.stl (the mesh to print), ${file}.scad (the same model as OpenSCAD source with sliders)`,
    `  What it is: ${idea.pitch}`,
    `  Size: ${sizeText(r)}`,
    `  Novelty index: ${index === undefined ? "not measured" : `${Math.round(index)} / 100`}${index === undefined ? "" : " (distance from the centre of the baseline ideas; a typical baseline idea scores about 20)"}`,
    `  Printable as it is: ${r.printable ? "yes" : "no"}. About ${r.est_grams} g of PLA at 20% infill.`,
    ...(r.warnings.length ? r.warnings.map((w) => `  Warning: ${w}`) : []),
    `  Print notes: ${idea.model3d?.program.notes || "none"}`,
    `  How the model was made: ${SOURCE_WORDS[idea.model3d?.source ?? "demo"]}.`,
  ].join("\n");
}

export function pairReadme(session: TankSession, baseline: { idea: Idea; build: CadBuild; file: string }, platform: { idea: Idea; build: CadBuild; file: string }): string {
  return [
    "Synthetic Shark Tank: the matched pair",
    "=====================================",
    "",
    "Two designs for the same brief, to print and put side by side.",
    session.brief ? `Brief: ${session.brief.challenge}` : "",
    "",
    block("BASELINE (the model asked plainly)", baseline.file, baseline.idea, baseline.build, session),
    "",
    block("PLATFORM (after the what-if, the persona and the distant analogy)", platform.file, platform.idea, platform.build, session),
    "",
    "Why print both: the baseline is what any model gives when asked plainly, the average answer. Held next to the platform design, it shows in the hand how far the idea moved from that average.",
    "",
    "Units are millimetres. Both meshes stand on the print bed as they should be printed.",
    session.mode === "demo" ? "This was a demo run: the ideas and models are scripted samples." : "",
    "",
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");
}
