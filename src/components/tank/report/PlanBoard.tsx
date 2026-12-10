"use client";
// The plan, drawn by Archify (vendor/archify): four interactive pages the owner can explore here at
// full width, open on their own, or download as single HTML files. Shown on the full-page diagrams
// view (/tank/[id]/report/diagrams), where its tabs are the page's only navigation.
import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { PLAN_VIEWS, type PlanView } from "@/lib/tank/planViews";
import type { TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const planSrc = (id: string, view: PlanView, download = false) =>
  `/api/tank/plan?id=${encodeURIComponent(id)}&view=${view}${download ? "&download=1" : ""}&v=${encodeURIComponent(id)}`;

export default function PlanBoard({ session, initial = "launch", onViewChange }: { session: TankSession; initial?: PlanView; onViewChange?: (v: PlanView) => void }) {
  const [view, setView] = useState<PlanView>(initial);
  // The page is redrawn when the session changes (a new winner, a new keep), so the frame key follows it.
  const stamp = session.updated_at;
  return (
    <section aria-label="Plan diagrams" className="space-y-4">
      <Tabs
        value={view}
        onValueChange={(v) => {
          setView(v as PlanView);
          onViewChange?.(v as PlanView);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <TabsList aria-label="Diagram" className="border-b-0">
            {PLAN_VIEWS.map((p) => (
              <TabsTrigger key={p.id} value={p.id}>
                {p.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex flex-wrap gap-2 pb-1">
            <Button asChild variant="ghost" size="sm">
              <a href={planSrc(session.id, view)} target="_blank" rel="noopener">
                <ExternalLink aria-hidden />
                Open in a new tab
              </a>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <a href={planSrc(session.id, view, true)} download>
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
              src={`${planSrc(session.id, p.id)}&t=${encodeURIComponent(stamp)}`}
              // Archify's page runs its own scripts; it gets no access to this app (no same-origin).
              sandbox="allow-scripts allow-downloads allow-popups"
              allow="fullscreen"
              loading="lazy"
              className="block h-[85vh] min-h-[560px] w-full rounded-xl border border-line bg-navy"
            />
          </TabsContent>
        ))}
      </Tabs>
      <p className="text-sm text-mist">
        Drawn with{" "}
        <a href="https://github.com/tt-a1i/archify" target="_blank" rel="noopener" className="dt-link">
          Archify
        </a>{" "}
        (open source, Apache-2.0). Each download is one HTML file that works offline. Use Export inside a view for an image.
      </p>
    </section>
  );
}
