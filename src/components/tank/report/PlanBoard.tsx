"use client";
// The plan, drawn by Archify (vendor/archify): four interactive pages the owner can explore here at
// full width, open on their own, or download as single HTML files. Shown on the full-page diagrams
// view (/tank/[id]/report/diagrams), where its tabs are the page's only navigation.
//
// Each page is fetched with POST, carrying this browser's copy of the session, and shown with
// srcDoc. A frame pointing at a GET url failed on a host whose instances do not share storage
// (Vercel without Redis): the GET could land on an instance that had never seen the session. The
// frame is also redrawn only when the page itself changes, not on every save of the session, which
// had made it reload over and over while the session was being put back on the server.
import { useEffect, useState } from "react";
import { Download, ExternalLink, RotateCw } from "lucide-react";
import { tankFile } from "@/lib/tank/clientSession";
import { PLAN_VIEWS, type PlanView } from "@/lib/tank/planViews";
import type { TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Sonar } from "@/components/ui/sonar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SessionDownload from "./SessionDownload";

/** The plain GET url of one diagram (a fallback link; the page itself uses POST). */
export const planSrc = (id: string, view: PlanView, download = false) =>
  `/api/tank/plan?id=${encodeURIComponent(id)}&view=${view}${download ? "&download=1" : ""}`;

type Loaded = { html: string } | { error: string };

/** `compact`: a shorter frame, for showing the board inside the Plan tab rather than on its own page. */
export default function PlanBoard({ session, initial = "launch", onViewChange, compact = false }: { session: TankSession; initial?: PlanView; onViewChange?: (v: PlanView) => void; compact?: boolean }) {
  const frameH = compact ? "h-[70vh] min-h-[480px]" : "h-[85vh] min-h-[560px]";
  const [view, setView] = useState<PlanView>(initial);
  const [pages, setPages] = useState<Partial<Record<PlanView, Loaded>>>({});
  const [attempt, setAttempt] = useState(0);
  // Fetched again when the session changes (a new winner, a new keep); kept if the page is the same.
  const stamp = session.updated_at;

  useEffect(() => {
    let off = false;
    tankFile("/api/tank/plan", { id: session.id, view }, session)
      .then((f) => f.blob.text())
      .then((html) => {
        if (off) return;
        setPages((prev) => {
          const cur = prev[view];
          return cur && "html" in cur && cur.html === html ? prev : { ...prev, [view]: { html } };
        });
      })
      .catch((e: Error) => {
        if (off) return;
        // Keep a page already on screen; only show the error when there is nothing to show.
        setPages((prev) => (prev[view] && "html" in prev[view]! ? prev : { ...prev, [view]: { error: e.message } }));
      });
    return () => {
      off = true;
    };
    // `session` itself changes with `stamp`; listing the stamp keeps this from running on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, view, stamp, attempt]);

  const current = pages[view];
  const html = current && "html" in current ? current.html : null;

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
              <a
                href={planSrc(session.id, view)}
                target="_blank"
                rel="noopener"
                onClick={(e) => {
                  if (!html) return; // not loaded yet: the plain link
                  e.preventDefault();
                  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
                  window.open(url, "_blank", "noopener");
                  setTimeout(() => URL.revokeObjectURL(url), 60_000);
                }}
              >
                <ExternalLink aria-hidden />
                Open in a new tab
              </a>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <SessionDownload session={session} endpoint="plan" params={{ view }} filename={`plan-${view}.html`}>
                <Download aria-hidden />
                Download
              </SessionDownload>
            </Button>
          </div>
        </div>
        {PLAN_VIEWS.map((p) => {
          const page = pages[p.id];
          return (
            <TabsContent key={p.id} value={p.id} className="pt-3">
              <p className="mb-3 text-sm text-mist">{p.hint}.</p>
              {page && "html" in page ? (
                <iframe
                  key={p.id}
                  title={p.label}
                  srcDoc={page.html}
                  // Archify's page runs its own scripts; it gets no access to this app (no same-origin).
                  sandbox="allow-scripts allow-downloads allow-popups"
                  allow="fullscreen"
                  className={`block ${frameH} w-full rounded-xl border border-line bg-navy`}
                />
              ) : page ? (
                <div role="alert" className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-xl border border-line px-6 text-center">
                  <p className="font-medium text-foam">The {p.label.toLowerCase()} could not be drawn.</p>
                  <p className="max-w-[560px] text-sm text-mist-hi">{page.error}</p>
                  <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                    <RotateCw aria-hidden />
                    Try again
                  </Button>
                </div>
              ) : (
                <div className={`flex ${frameH} items-center justify-center rounded-xl border border-line`}>
                  <Sonar label={`Drawing the ${p.label.toLowerCase()}`} />
                </div>
              )}
            </TabsContent>
          );
        })}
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
