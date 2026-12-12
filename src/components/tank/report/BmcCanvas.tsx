"use client";
// The Business Model Canvas for the winning idea, drawn on the Plan tab (part 7) from bmcModel(),
// the same data as the downloadable one-page HTML canvas (src/lib/tank/bmc.ts). Two exports: the
// HTML file, and the same page opened in a new tab to print or save as PDF (A4 landscape).
import { useMemo } from "react";
import { Download, Printer } from "lucide-react";
import { BMC_COLOURS, bmcHtml, bmcModel, type BmcBlockId } from "@/lib/tank/bmc";
import type { TankSession } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { PlanBlock } from "./PlanSummary";
import SessionDownload from "./SessionDownload";

/** Where each box sits on the classic canvas (10 columns, 3 rows) on wide screens; stacked below lg. */
const PLACE: [BmcBlockId, string][] = [
  ["partners", "lg:col-start-1 lg:col-span-2 lg:row-start-1 lg:row-span-2"],
  ["activities", "lg:col-start-3 lg:col-span-2 lg:row-start-1"],
  ["resources", "lg:col-start-3 lg:col-span-2 lg:row-start-2"],
  ["value", "lg:col-start-5 lg:col-span-2 lg:row-start-1 lg:row-span-2"],
  ["relationships", "lg:col-start-7 lg:col-span-2 lg:row-start-1"],
  ["channels", "lg:col-start-7 lg:col-span-2 lg:row-start-2"],
  ["segments", "lg:col-start-9 lg:col-span-2 lg:row-start-1 lg:row-span-2"],
  ["costs", "lg:col-start-1 lg:col-span-5 lg:row-start-3"],
  ["revenue", "lg:col-start-6 lg:col-span-5 lg:row-start-3"],
];

/** The canvas's two exports. Also shown in the Plan tab's top strip, next to the jump links. */
export function BmcExportButtons({ session, size = "md" }: { session: TankSession; size?: "sm" | "md" }) {
  const m = useMemo(() => bmcModel(session), [session]);
  if (!m) return null;
  const openToPrint = () => {
    const url = URL.createObjectURL(new Blob([bmcHtml(m, new Date().toISOString())], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button variant="outline" size={size} onClick={openToPrint}>
        <Printer aria-hidden />
        Print or save as PDF
      </Button>
      <Button asChild variant="primary" size={size}>
        <SessionDownload session={session} endpoint="export" params={{ kind: "bmc" }} filename={`${session.id}-bmc.html`}>
          <Download aria-hidden />
          Export canvas
        </SessionDownload>
      </Button>
    </div>
  );
}

export default function BmcCanvas({ session }: { session: TankSession }) {
  const m = useMemo(() => bmcModel(session), [session]);
  if (!m) return null;

  return (
    <PlanBlock
      id="plan-bmc"
      title="Business Model Canvas"
      note={`${m.name}, filled in from the idea, the brief and its launch plan.`}
      action={<BmcExportButtons session={session} />}
    >
      <div className="grid gap-2 lg:grid-cols-10">
        {PLACE.map(([id, place]) => {
          const b = m.blocks[id];
          const c = BMC_COLOURS[id];
          return (
            <section key={id} className={`min-w-0 rounded-lg border border-line border-t-4 p-4 ${place}`} style={{ background: c.tint, borderTopColor: c.ink }} aria-label={b.title}>
              <h3 className="text-sm font-semibold" style={{ color: c.ink }}>
                {b.title}
              </h3>
              <p className="mt-0.5 mb-2 text-xs text-mist">{b.question}</p>
              <ul className="list-disc space-y-1 pl-4 text-sm break-words text-foam">
                {b.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {m.assumptions.length > 0 && (
        <Panel tone="inset" pad="sm" className="border-l-4 border-l-mist">
          <h3 className="text-sm font-semibold text-foam">Riskiest guesses (the Sharks&apos; open questions)</h3>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-mist-hi">
            {m.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Panel>
      )}
      <p className="text-xs text-mist">{m.note}</p>
    </PlanBlock>
  );
}
