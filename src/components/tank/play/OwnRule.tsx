"use client";
// "Write your own rule to break": a blank card with one line to get people started.
import { useState } from "react";
import { Check, PenLine } from "lucide-react";
import type { Provocation } from "@/lib/tank/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useTank } from "../TankProvider";

export default function OwnRule({ chosen, dimmed }: { chosen: Provocation | null; dimmed: boolean }) {
  const { act } = useTank();
  const mine = chosen?.source === "user" ? chosen : null;
  const [text, setText] = useState(mine?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = !!mine && mine.text === text.trim();

  const use = async () => {
    setBusy(true);
    setError(null);
    try {
      await act("choose_provocation", { text }, { quiet: true, key: "choose_provocation:own" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn("flex h-full flex-col rounded-xl border border-dashed bg-navy p-6", mine ? "border-solid border-foam ring-1 ring-foam" : "border-line-strong", dimmed && "opacity-60 focus-within:opacity-100 hover:opacity-100")}>
      <p className="dt-label flex items-center gap-2">
        <PenLine className="size-4" aria-hidden />
        Your own
      </p>
      <label htmlFor="own-rule" className="mt-4 block text-xl leading-tight font-semibold text-foam">
        Write your own rule to break
      </label>
      <p id="own-rule-help" className="mt-3 text-[15px] text-mist-hi">
        Start with “What if it did not have to…” or “What if it was not allowed to…”.
      </p>
      <Textarea
        id="own-rule"
        rows={3}
        maxLength={400}
        value={text}
        aria-describedby="own-rule-help"
        placeholder="What if it did not have to…"
        className="mt-4"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void use();
        }}
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant={saved ? "secondary" : "outline"} disabled={busy || saved || !text.trim()} onClick={use}>
          {busy ? "Saving…" : mine ? "Use my new wording" : "Use my rule"}
        </Button>
        {saved && (
          <span className="flex items-center gap-1.5 text-sm font-semibold text-foam">
            <Check className="size-4" aria-hidden />
            Your provocation
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-coral">
          {error}
        </p>
      )}
    </div>
  );
}
