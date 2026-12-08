"use client";
// The matched pair (Stage 5): the best BASELINE design and the best PLATFORM design, side by
// side at the same scale, and one download with both STL files, both .scad files and a README.
import { useState } from "react";
import { Download } from "lucide-react";
import { ideaById, type Idea, type TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { NoveltyBadge } from "@/components/ui/novelty";
import { Panel, PanelLabel } from "@/components/ui/panel";
import { Ping } from "@/components/ui/sonar";
import { useTank } from "../TankProvider";
import { decodeBase64 } from "../three/meshes";
import Viewer from "../three/Viewer";
import { fetchBuild, fileSlug, pairReadme, saveFile, sizeText } from "./files";
import { zipBytes } from "./zip";

const SELECT = "min-h-11 w-full rounded-xl border border-line bg-ocean px-3 text-base text-foam hover:border-line-strong disabled:opacity-50";

function Slot({ role, hint, idea, options, onPick, onBuild, working }: { role: string; hint: string; idea: Idea | null; options: Idea[]; onPick: (id: string) => void; onBuild: (idea: Idea) => void; working: boolean }) {
  const { session } = useTank();
  const id = `pair-${role.toLowerCase()}`;
  const m = idea?.model3d ?? null;
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="text-sm">
        {role}
      </Label>
      <p className="mt-1 text-sm text-mist">{hint}</p>
      <select id={id} className={`${SELECT} mt-3`} value={idea?.id ?? ""} onChange={(e) => onPick(e.target.value)} disabled={options.length === 0}>
        {options.length === 0 && <option value="">None yet</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      {idea && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-mist">
          <span>
            Novelty <NoveltyBadge index={session.novelty?.points[idea.id]?.index} />
          </span>
          {m?.report ? (
            <>
              <span className="dt-num">{sizeText(m.report)}</span>
              <span className={m.report.printable ? "text-foam" : "text-coral"}>{m.report.printable ? "Printable" : "Needs work"}</span>
            </>
          ) : working ? (
            <span className="inline-flex items-center gap-2">
              <Ping /> Building the model…
            </span>
          ) : (
            <>
              <span className={m?.error ? "text-coral" : undefined}>{m?.error ?? "No 3D model yet."}</span>
              <Button size="sm" onClick={() => onBuild(idea)}>
                Build this model
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function MatchedPair({ baseline, platform, baselineOptions, platformOptions, onPick }: { baseline: Idea | null; platform: Idea | null; baselineOptions: Idea[]; platformOptions: Idea[]; onPick: (which: "baseline" | "platform", id: string) => void }) {
  const { session, call, busy } = useTank();
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const build = (idea: Idea) => call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}` }).catch(() => {});

  async function exportPair() {
    if (!baseline || !platform) return;
    setWorking(true);
    setProblem(null);
    try {
      // Make any missing model first, then take both builds for the saved dimensions.
      let s: TankSession = session;
      for (const idea of [baseline, platform]) if (!ideaById(s, idea.id)?.model3d) s = await call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}`, quiet: true });
      const b = ideaById(s, baseline.id);
      const p = ideaById(s, platform.id);
      if (!b?.model3d || !p?.model3d) throw new Error("One of the two models could not be made. Build it above, then try again.");
      const [bb, pb] = await Promise.all([fetchBuild(b.model3d.program, b.model3d.values), fetchBuild(p.model3d.program, p.model3d.values)]);
      const bf = `baseline-${fileSlug(b.name)}`;
      const pf = `platform-${fileSlug(p.name)}`;
      const zip = zipBytes([
        { name: `${bf}.stl`, data: decodeBase64(bb.stl_b64) },
        { name: `${pf}.stl`, data: decodeBase64(pb.stl_b64) },
        { name: `${bf}.scad`, data: bb.scad },
        { name: `${pf}.scad`, data: pb.scad },
        { name: "README.txt", data: pairReadme(s, { idea: b, build: bb, file: bf }, { idea: p, build: pb, file: pf }) },
      ]);
      saveFile(`matched-pair-${fileSlug(p.name)}.zip`, zip, "application/zip");
    } catch (e) {
      setProblem((e as Error).message || "The pair could not be exported.");
    } finally {
      setWorking(false);
    }
  }

  const describe = (role: string, idea: Idea | null) => (idea ? `${role}: ${idea.name}${idea.model3d?.report ? `, ${sizeText(idea.model3d.report)}` : ", no model yet"}` : `${role}: none chosen`);
  return (
    <Panel tone="solid" aria-labelledby="pair-title">
      <PanelLabel>The matched pair</PanelLabel>
      <h2 id="pair-title" className="mt-2 text-2xl text-foam">
        Print the obvious answer next to yours.
      </h2>
      <p className="mt-2 max-w-[720px] text-mist">The baseline is what a model gives when asked plainly. Held next to the platform design, it shows in the hand how far the idea moved from the average. Both are drawn at the same scale, each on its own 220 mm print bed.</p>
      <Viewer
        className="mt-6 h-[260px] sm:h-[360px]"
        fitKey={`${baseline?.id ?? "-"}|${platform?.id ?? "-"}`}
        models={[
          { id: `b:${baseline?.id ?? ""}`, hash: baseline?.model3d?.hash, tone: "baseline" },
          { id: `p:${platform?.id ?? ""}`, hash: platform?.model3d?.hash, tone: "platform" },
        ]}
        description={`The matched pair side by side. ${describe("Baseline on the left", baseline)}. ${describe("Platform on the right", platform)}.`}
      />
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <Slot role="Baseline" hint="On the left. The plain answer." idea={baseline} options={baselineOptions} onPick={(id) => onPick("baseline", id)} onBuild={build} working={!!baseline && busy(`cad:${baseline.id}`)} />
        <Slot role="Platform" hint="On the right. Your idea." idea={platform} options={platformOptions} onPick={(id) => onPick("platform", id)} onBuild={build} working={!!platform && busy(`cad:${platform.id}`)} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <Button variant="primary" onClick={exportPair} disabled={!baseline || !platform || working}>
          {working ? <Ping /> : <Download aria-hidden />}
          Export the matched pair
        </Button>
        <p className="text-sm text-mist">One zip: both STL files, both OpenSCAD files and a README saying which is which.</p>
      </div>
      {problem && (
        <p className="mt-3 text-sm text-coral" role="alert">
          {problem}
        </p>
      )}
    </Panel>
  );
}
