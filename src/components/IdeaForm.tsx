"use client";
// Form for one product proposal: used to edit a card (Gate 2), to enter an idea
// for scoring, and by the Wizard-of-Oz operator.
import { useState } from "react";
import { METHODS, type IdeaFields } from "@/lib/schemas";
import { CARD_FIELDS } from "./IdeaCard";

export const EMPTY_IDEA: IdeaFields = {
  name: "", pitch: "", target_customer: "", problem_solved: "", differentiation: "", price_point: "", method: "SCAMPER", method_detail: "",
};

/** Controlled fields only (no buttons), so several can sit in one operator form. */
export function IdeaFieldsEditor({
  value,
  onChange,
  showMethod = true,
}: {
  value: IdeaFields;
  onChange: (v: IdeaFields) => void;
  showMethod?: boolean;
}) {
  const set = (k: keyof IdeaFields, v: string) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-2 text-sm">
      <label className="block">
        <span className="kicker">Name</span>
        <input className="input mt-1" value={value.name} onChange={(e) => set("name", e.target.value)} />
      </label>
      <label className="block">
        <span className="kicker">One-line pitch</span>
        <input className="input mt-1" value={value.pitch} onChange={(e) => set("pitch", e.target.value)} />
      </label>
      {CARD_FIELDS.map(([k, label]) => (
        <label key={k} className="block">
          <span className="text-[10px] uppercase tracking-[0.2em] text-muted">{label}</span>
          <textarea className="input mt-1" rows={k === "price_point" ? 1 : 2} value={value[k] as string} onChange={(e) => set(k, e.target.value)} />
        </label>
      ))}
      {showMethod && (
        <div className="grid gap-2">
          <label className="block">
            <span className="text-[10px] uppercase tracking-[0.2em] text-muted">Ideation method</span>
            <select className="input mt-1" value={value.method} onChange={(e) => set("method", e.target.value)}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] uppercase tracking-[0.2em] text-muted">Specific move</span>
            <input className="input mt-1" placeholder="e.g. Combine / Principle 1: Segmentation / lighthouse" value={value.method_detail} onChange={(e) => set("method_detail", e.target.value)} />
          </label>
        </div>
      )}
    </div>
  );
}

export default function IdeaForm({
  initial = EMPTY_IDEA,
  title,
  showMethod = true,
  onSave,
  onCancel,
}: {
  initial?: IdeaFields;
  title: string;
  showMethod?: boolean;
  onSave: (v: IdeaFields) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState<IdeaFields>(initial);
  return (
    <div className="card space-y-3 border-gold/50">
      <div className="display text-2xl">{title}</div>
      <IdeaFieldsEditor value={v} onChange={setV} showMethod={showMethod} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={!v.name.trim() || !v.pitch.trim()} onClick={() => onSave(v)}>
          Save
        </button>
        {onCancel && (
          <button className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
