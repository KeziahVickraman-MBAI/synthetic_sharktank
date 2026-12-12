"use client";
// The wait while the first ideas are made. On a live run every connected model writes ideas for four
// industries at once. The board has a 40-second budget (src/lib/tank/speed.ts BOARD_MS): a slow GLM or
// Kimi slot is handed to Claude as well, and any call still running at the budget is dropped, so the
// wait ends within about 45 seconds with ideas or an error. The clock shows it is not stuck.
import { useEffect, useState } from "react";
import { Sonar } from "@/components/ui/sonar";

/** After this long, say that one model is slow and the rest of the ideas will still come. */
export const SLOW_AFTER_S = 35;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function IdeasWait({ label, live }: { label: string; live: boolean }) {
  const [started] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(t);
  }, [started]);

  if (!live) return <Sonar label={label} detail="Laying out four industries and their ideas." className="items-start text-left" />;
  return (
    <div className="space-y-2">
      <Sonar
        label={label}
        detail="Each connected model is writing ideas for four industries, all at the same time. This takes up to about 45 seconds."
        className="items-start text-left"
      />
      {/* The clock is for sighted readers only: a screen reader would read it out every second. */}
      <p className="dt-num text-sm text-mist" aria-hidden>
        {clock(seconds)} so far
      </p>
      <p className="text-sm text-mist-hi" aria-live="polite">
        {seconds >= SLOW_AFTER_S ? "Nearly there. Any model still writing is stopped at the time limit, and the ideas that are ready will show." : ""}
      </p>
    </div>
  );
}
