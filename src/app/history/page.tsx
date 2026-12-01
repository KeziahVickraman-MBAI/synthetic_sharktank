"use client";
// Process history for the presentation: raw sketches, whiteboard photos and earlier
// prompts, in date order. Photos are shrunk in the browser before saving.
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

interface Entry {
  id: string;
  date: string;
  title: string;
  type: "sketch" | "whiteboard" | "prompt" | "note";
  text: string;
  images: string[];
  created_at: string;
}
const TYPES: Entry["type"][] = ["sketch", "whiteboard", "prompt", "note"];
const today = () => new Date().toISOString().slice(0, 10);
// Date starts empty (no clock reads during pre-rendering); saving without a date uses today.
const blank = (): Omit<Entry, "id" | "created_at"> => ({ date: "", title: "", type: "note", text: "", images: [] });

/** Resize to max 1400px and re-encode as JPEG, so a phone photo becomes ~150–300 KB. */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.75));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function EntryForm({ initial, onSaved, onCancel }: { initial: Partial<Entry>; onSaved: () => void; onCancel?: () => void }) {
  const [e, setE] = useState({ ...blank(), ...initial });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function addImages(files: FileList | null) {
    if (!files) return;
    const imgs = await Promise.all([...files].map(shrink));
    setE((x) => ({ ...x, images: [...x.images, ...imgs] }));
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      await api("/api/history", "POST", { ...e, date: e.date || today() });
      setE({ ...blank() });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-3 border-ink">
      <div className="grid gap-2 sm:grid-cols-[auto_auto_1fr]">
        <input type="date" className="input" title="Leave empty for today" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} />
        <select className="input" value={e.type} onChange={(x) => setE({ ...e, type: x.target.value as Entry["type"] })}>
          {TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <input className="input" placeholder="Title, e.g. First whiteboard of the flow" value={e.title} onChange={(x) => setE({ ...e, title: x.target.value })} />
      </div>
      <textarea
        className="input font-mono text-xs"
        rows={6}
        placeholder="Notes, or paste an earlier prompt exactly as it was"
        value={e.text}
        onChange={(x) => setE({ ...e, text: x.target.value })}
      />
      <div className="flex flex-wrap items-center gap-2">
        {e.images.map((src, i) => (
          <span key={i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-20 rounded border border-rule" />
            <button className="absolute -top-2 -right-2 grid h-5 w-5 place-items-center rounded-full bg-weak text-xs text-paper" onClick={() => setE({ ...e, images: e.images.filter((_, j) => j !== i) })}>
              ×
            </button>
          </span>
        ))}
        <label className="btn cursor-pointer">
          + Photos / sketches
          <input type="file" accept="image/*" multiple className="hidden" onChange={(x) => addImages(x.target.files)} />
        </label>
      </div>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy || !e.title.trim()} onClick={save}>
          Save entry
        </button>
        {onCancel && (
          <button className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      {error && <p className="text-sm text-weak">{error}</p>}
    </div>
  );
}

export default function HistoryPage() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const load = () => api<Entry[]>("/api/history").then(setEntries).catch(() => setEntries([]));
  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <div className="label">For the presentation</div>
        <h1 className="heading text-[2rem] sm:text-[40px] mt-1">Process history</h1>
        <p className="text-sm text-slate mt-1">Raw sketches, whiteboard photos and earlier prompts, in date order.</p>
      </div>
      <EntryForm initial={{}} onSaved={load} />

      <ol className="relative space-y-8 border-l border-rule pl-6">
        {entries?.map((e) =>
          editing === e.id ? (
            <li key={e.id}>
              <EntryForm initial={e} onSaved={() => (setEditing(null), load())} onCancel={() => setEditing(null)} />
            </li>
          ) : (
            <li key={e.id} className="relative space-y-2">
              <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-ink bg-sheet" />
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="num text-sm font-semibold text-ink">{e.date}</span>
                <span className="chip">{e.type}</span>
                <h2 className="heading text-2xl">{e.title}</h2>
                <span className="ml-auto flex gap-2 text-xs">
                  <button className="hover:text-action" onClick={() => setEditing(e.id)}>
                    Edit
                  </button>
                  <button
                    className="hover:text-weak"
                    onClick={async () => {
                      if (confirm(`Delete “${e.title}”?`)) {
                        await api(`/api/history?id=${e.id}`, "DELETE");
                        load();
                      }
                    }}
                  >
                    Delete
                  </button>
                </span>
              </div>
              {e.text && (
                <pre className={`whitespace-pre-wrap rounded-md border border-rule bg-ink/40 p-3 text-xs ${e.type === "prompt" ? "font-mono" : "font-sans text-sm"}`}>
                  {e.text}
                </pre>
              )}
              {e.images.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {e.images.map((src, i) => (
                    <button key={i} onClick={() => setZoom(src)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`${e.title} ${i + 1}`} className="h-40 rounded-md border border-rule hover:border-ink" />
                    </button>
                  ))}
                </div>
              )}
            </li>
          ),
        )}
        {entries?.length === 0 && <li className="text-sm text-slate">No entries yet.</li>}
      </ol>

      {zoom && (
        <button className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-6" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-md" />
        </button>
      )}
    </div>
  );
}
