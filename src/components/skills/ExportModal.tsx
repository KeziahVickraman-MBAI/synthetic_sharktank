"use client";
// GATE 5: preview every generated file, edit the skill name and description, then download.
import { Download, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { Session } from "@/lib/schemas";
import { buildFiles, defaultDescription, defaultSlug, validateDescription, validateSlug } from "@/lib/skills/buildSkill";
import { chosenIdea } from "@/lib/skills/needs";
import { skillZip } from "@/lib/skills/zip";
import type { ExportBlock } from "@/lib/skills/types";

function save(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ExportModal({
  session,
  swept,
  onClose,
  onLogged,
}: {
  session: Session;
  swept: boolean;
  onClose: () => void;
  onLogged: (e: ExportBlock) => void;
}) {
  const slug0 = defaultSlug(chosenIdea(session)?.name ?? "product");
  const desc0 = defaultDescription(session);
  const [slug, setSlug] = useState(slug0);
  const [desc, setDesc] = useState(desc0);
  const [tab, setTab] = useState("SKILL.md");
  const [msg, setMsg] = useState("");
  const [zipFailed, setZipFailed] = useState(false);

  const slugError = validateSlug(slug);
  const descError = validateDescription(desc);
  const files = useMemo(() => buildFiles(session, { slug: slugError ? slug0 : slug, description: descError ? desc0 : desc, swept }), [session, slug, desc, swept, slugError, descError, slug0, desc0]);
  const skillMd = files[0].content;
  const ok = !slugError && !descError;

  const log = (format: ExportBlock["format"]) =>
    onLogged({
      slug,
      name_edited: slug !== slug0,
      description_edited: desc !== desc0,
      files: files.map((f) => f.path),
      format,
      exported_at: new Date().toISOString(),
      build_skill_md: skillMd,
    });

  function downloadZip() {
    try {
      const bytes = skillZip(slug, files);
      save(`${slug}.zip`, bytes as BlobPart, "application/zip");
      setZipFailed(false);
      setMsg(`Downloaded ${slug}.zip`);
      log("zip");
    } catch {
      setZipFailed(true);
      setMsg("");
    }
  }
  function downloadMd() {
    save("SKILL.md", skillMd, "text/markdown");
    setMsg("Downloaded SKILL.md");
    log("md");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(skillMd);
      setMsg("SKILL.md copied to clipboard");
      log("clipboard");
    } catch {
      setMsg("Copy failed: your browser blocked clipboard access. Use Download SKILL.md instead.");
    }
  }

  const tree = [`${slug}/`, "├── SKILL.md", "└── references/", ...files.slice(1).map((f, i, arr) => `    ${i === arr.length - 1 ? "└──" : "├──"} ${f.path.replace("references/", "")}`)].join("\n");
  const tabs = [...files.map((f) => f.path), "Folder"];
  const content = tab === "Folder" ? tree : files.find((f) => f.path === tab)?.content ?? "";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label="Export build skill">
      <div className="card w-full max-w-5xl max-h-[92vh] overflow-y-auto space-y-4 border-ink">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="label">Your build brief · Export preview</div>
            <h2 className="heading text-[28px] mt-1">Your build skill</h2>
            <p className="text-sm text-slate">
              Review every file before downloading. {swept ? "Includes your confirmed skill map." : "Exported without helper skills."}
            </p>
          </div>
          <button className="btn" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_2fr]">
          <label className="block text-sm">
            <span className="label">Skill name</span>
            <input className={`input mt-1 font-mono ${slugError ? "border-weak!" : ""}`} value={slug} onChange={(e) => setSlug(e.target.value)} />
            {slugError ? <span className="text-xs text-weak">{slugError}</span> : <span className="text-xs text-slate">{slug.length}/64</span>}
          </label>
          <label className="block text-sm">
            <span className="label">Description</span>
            <textarea className={`input mt-1 ${descError ? "border-weak!" : ""}`} rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} />
            {descError ? <span className="text-xs text-weak">{descError}</span> : <span className="text-xs text-slate">{desc.length}/999</span>}
          </label>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-rule">
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 text-xs font-mono rounded-t ${tab === t ? "bg-paper text-ink font-semibold border border-b-0 border-rule" : "text-slate hover:text-ink"}`}>
              {t}
            </button>
          ))}
        </div>
        <pre className="max-h-[40vh] overflow-auto whitespace-pre-wrap rounded-md border border-rule bg-sheet p-4 text-xs leading-relaxed">{content}</pre>

        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={!ok} onClick={downloadZip}>
            <Download className="h-4 w-4" aria-hidden /> Download skill (.zip)
          </button>
          <button className="btn" disabled={!ok} onClick={downloadMd}>
            Download SKILL.md only
          </button>
          <button className="btn" disabled={!ok} onClick={copy}>
            Copy SKILL.md
          </button>
          {msg && <span className="self-center text-sm text-strong">{msg}</span>}
        </div>
        {zipFailed && <p className="text-sm text-weak">Couldn&apos;t create the .zip in this browser. Use Download SKILL.md only or Copy instead.</p>}
        <p className="text-xs text-slate">
          Upload the .zip to Claude under Settings → Capabilities → Skills, or paste SKILL.md into any chat as a prompt. Helper skills are installed
          separately from their source links.
        </p>
      </div>
    </div>
  );
}
