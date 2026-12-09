"use client";
// The plan, drawn by Archify (vendor/archify): three interactive pages the owner can explore here,
// open on their own, or download as single HTML files.
import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { PLAN_VIEWS, type PlanView } from "@/lib/tank/planViews";
import type { TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const src = (id: string, view: PlanView, download = false) =>
  `/api/tank/plan?id=${encodeURIComponent(id)}&view=${view}${download ? "&download=1" : ""}&v=${encodeURIComponent(id)}`;

export default function PlanBoard({ session }: { session: TankSession }) {
  const [view, setView] = useState<PlanView>("launch");
  // The page is redrawn when the session changes (a new winner, a new keep), so the frame key follows it.
  const stamp = session.updated_at;
  return (
    <section aria-labelledby="plan-board" className="space-y-4">
      <div className="flex flex-col gap-1">
        <h2 id="plan-board" className="text-2xl">
          Your plan
        </h2>
        <p className="text-mist-hi">Four views of the same run: the launch plan, the same plan week by week, every idea, and everything that happened. Select a box to read more; use Export inside a view for an image.</p>
      </div>
      <Tabs value={view} onValueChange={(v) => setView(v as PlanView)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <TabsList className="border-b-0">
            {PLAN_VIEWS.map((p) => (
              <TabsTrigger key={p.id} value={p.id}>
                {p.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex gap-2 pb-1">
            <Button asChild variant="ghost" size="sm">
              <a href={src(session.id, view)} target="_blank" rel="noopener">
                <ExternalLink aria-hidden />
                Open full page
              </a>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <a href={src(session.id, view, true)} download>
                <Download aria-hidden />
                Download
              </a>
            </Button>
          </div>
        </div>
        {PLAN_VIEWS.map((p) => (
          <TabsContent key={p.id} value={p.id} className="pt-3">
            <p className="mb-3 text-sm text-mist">{p.hint}.</p>
            <iframe
              key={`${p.id}-${stamp}`}
              title={p.label}
              src={`${src(session.id, p.id)}&t=${encodeURIComponent(stamp)}`}
              // Archify's page runs its own scripts; it gets no access to this app (no same-origin).
              sandbox="allow-scripts allow-downloads allow-popups"
              allow="fullscreen"
              loading="lazy"
              className="block h-[78vh] min-h-[560px] w-full rounded-xl border border-line bg-navy"
            />
          </TabsContent>
        ))}
      </Tabs>
      <p className="text-sm text-mist">
        Drawn with{" "}
        <a href="https://github.com/tt-a1i/archify" target="_blank" rel="noopener" className="dt-link">
          Archify
        </a>{" "}
        (open source, Apache-2.0). Each download is one HTML file that works offline.
      </p>
    </section>
  );
}
