"use client";
// Stage 3: "Use your own industries". The owner types up to four industries (a name, and optionally one
// line on it). They take places on the board and the catalogue fills the rest, so four are always shown.
import { useState } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { CUSTOM_DESCRIPTION_MAX, CUSTOM_NAME_MAX, MAX_CUSTOM } from "../../../../config/tank/industries";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Ping } from "@/components/ui/sonar";

interface Row {
  name: string;
  description: string;
}
const EMPTY: Row = { name: "", description: "" };

export default function CustomIndustries({ onSubmit, busy, disabled, replacing, className, saving = false }: { onSubmit: (rows: Row[]) => void; busy: boolean; disabled: boolean; replacing: boolean; className?: string; saving?: boolean }) {
  const [rows, setRows] = useState<Row[]>([{ ...EMPTY }]);
  const set = (k: number, patch: Partial<Row>) => setRows((r) => r.map((x, i) => (i === k ? { ...x, ...patch } : x)));
  const filled = rows.filter((r) => r.name.trim());
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filled.length) onSubmit(filled);
  };
  return (
    <form onSubmit={submit} className={className} aria-label="Use your own industries">
      <fieldset disabled={disabled || busy} className="space-y-3">
        <legend className="text-[15px] font-medium text-foam">Use your own industries</legend>
        <p className="text-sm text-mist">
          Name up to {MAX_CUSTOM} kinds of AI-native device you want ideas for, such as “Elderly care” or “Balcony gardening”. {replacing ? "They replace industries on screen; kept ideas stay. " : ""}Any places left over are filled with industries picked for your brief.
        </p>
        {rows.map((row, k) => (
          <div key={k} className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex-1 space-y-1">
              <Label htmlFor={`custom-industry-${k}`} className="sr-only">
                Industry {k + 1}
              </Label>
              <Input id={`custom-industry-${k}`} value={row.name} maxLength={CUSTOM_NAME_MAX} placeholder={`Industry ${k + 1}, e.g. Elderly care`} onChange={(e) => set(k, { name: e.target.value })} />
            </div>
            <div className="flex-[2] space-y-1">
              <Label htmlFor={`custom-industry-desc-${k}`} className="sr-only">
                One line on industry {k + 1} (optional)
              </Label>
              <Input id={`custom-industry-desc-${k}`} value={row.description} maxLength={CUSTOM_DESCRIPTION_MAX} placeholder="Optional: one line on what devices here do" onChange={(e) => set(k, { description: e.target.value })} />
            </div>
            {rows.length > 1 && (
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove industry ${k + 1}`} onClick={() => setRows((r) => r.filter((_, i) => i !== k))}>
                <X aria-hidden />
              </Button>
            )}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          {rows.length < MAX_CUSTOM && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setRows((r) => [...r, { ...EMPTY }])}>
              <Plus aria-hidden />
              Add another
            </Button>
          )}
          <Button type="submit" variant="secondary" disabled={!filled.length}>
            {busy ? <Ping /> : <Sparkles aria-hidden />}
            {busy ? (saving ? "Saving choices" : "Making ideas") : `Use ${filled.length > 1 ? "these industries" : "this industry"}`}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
