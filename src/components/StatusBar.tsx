"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

interface Status {
  model: string;
  mock: boolean;
  versions: Record<string, string>;
}

let cached: Promise<Status> | null = null;
const getStatus = () => (cached ??= api<Status>("/api/prompts"));

function useStatus() {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => {
    getStatus().then(setS).catch(() => {});
  }, []);
  return s;
}

/** Shown on every page while the app uses scripted demo answers instead of Claude. */
export function DemoBanner() {
  const s = useStatus();
  if (!s?.mock) return null;
  return (
    <div className="bg-gold text-ocean text-center text-xs font-semibold py-1.5 px-4">
      DEMO MODE: scripted sample answers, no AI calls. Add ANTHROPIC_API_KEY to .env.local and restart to
      go live. Demo sessions are flagged and kept apart from real data.
    </div>
  );
}

/** Footer: model and the active version of every prompt. */
export default function StatusBar() {
  const s = useStatus();
  if (!s) return null;
  return (
    <footer className="border-t border-line/70 text-xs text-muted">
      <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap gap-x-4 gap-y-1">
        <span>
          model <code className="text-gold-soft">{s.model}</code>
        </span>
        {Object.entries(s.versions).map(([id, v]) => (
          <span key={id}>
            {id} <code className="text-ink/80">v{v}</code>
          </span>
        ))}
      </div>
    </footer>
  );
}
