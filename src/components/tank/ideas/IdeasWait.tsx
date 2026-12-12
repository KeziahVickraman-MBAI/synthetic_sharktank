"use client";
// The wait while the first ideas are made. On a live run every connected model writes ideas for four
// industries at once, and the answer arrives only when the slowest one is done: about two and a half
// minutes on the deployed site (session tank_20261212_131f5c, 12 Dec 2026). A spinner alone looked
// stuck, so this shows how long it has been and what to expect. Each model call stops on its own
// deadline inside the route's 300-second limit, so the wait always ends with ideas or an error.
import { useEffect, useState } from "react";
import { Sonar } from "@/components/ui/sonar";

/** After this long, say that one model is slow and the rest of the ideas will still come. */
export const SLOW_AFTER_S = 240;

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
        detail="Each connected model is writing ideas for four industries, all at the same time. This usually takes two to three minutes. You can keep this page open."
        className="items-start text-left"
      />
      {/* The clock is for sighted readers only: a screen reader would read it out every second. */}
      <p className="dt-num text-sm text-mist" aria-hidden>
        {clock(seconds)} so far
      </p>
      <p className="text-sm text-mist-hi" aria-live="polite">
        {seconds >= SLOW_AFTER_S ? "One of the models is taking longer than usual. It has a time limit, so the ideas from the others will still arrive in the next minute." : ""}
      </p>
    </div>
  );
}
