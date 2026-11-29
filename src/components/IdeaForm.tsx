"use client";
import { useState } from "react";
import { DISTANCES, OPERATORS, type Idea } from "@/lib/schemas";

type Fields = Pick<
  Idea,
  | "name"
  | "pitch"
  | "target_customer"
  | "value_proposition"
  | "revenue_model"
  | "why_now"
  | "operators"
  | "blocks_mutated"
  | "mutation_note"
  | "distance"
  | "core_twist"
  | "riskiest_assumption"
>;

const EMPTY: Fields = {
  name: "",
  pitch: "",
  target_customer: "",
  value_proposition: "",
  revenue_model: "",
  why_now: "",
  operators: [],
  blocks_mutated: [],
  mutation_note: "",
  distance: "UNSET",
  core_twist: "",
  riskiest_assumption: "",
};

const TEXT_FIELDS: { key: keyof Fields; label: string; required?: boolean }[] = [
  { key: "name", label: "Name", required: true },
  { key: "pitch", label: "One-line pitch", required: true },
  { key: "target_customer", label: "Target customer" },
  { key: "value_proposition", label: "Value proposition" },
  { key: "revenue_model", label: "How it makes money" },
  { key: "why_now", label: "Why now" },
  { key: "core_twist", label: "Core twist (what makes it original)" },
  { key: "riskiest_assumption", label: "Riskiest assumption to test" },
];

export default function IdeaForm({
  title,
  initial,
  onSave,
  onCancel,
}: {
  title: string;
  initial?: Idea;
  onSave: (fields: Fields) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState<Fields>(() => {
    if (!initial) return EMPTY;
    const out = { ...EMPTY };
    for (const k of Object.keys(EMPTY) as (keyof Fields)[]) (out as Record<string, unknown>)[k] = initial[k];
    return out;
  });

  const toggleOp = (op: (typeof OPERATORS)[number]) =>
    setF((x) => ({
      ...x,
      operators: x.operators.includes(op) ? x.operators.filter((o) => o !== op) : [...x.operators, op],
    }));

  return (
    <div className="card space-y-3 text-sm border-gold/50">
      <h4 className="display text-3xl">{title}</h4>
      <p className="text-xs text-muted">Only name and pitch are required.</p>
      {TEXT_FIELDS.map(({ key, label, required }) => (
        <label key={key} className="block">
          <span className="kicker text-[10px]!">
            {label}
            {required && " *"}
          </span>
          <textarea
            className="input mt-1"
            rows={key === "name" ? 1 : 2}
            value={f[key] as string}
            onChange={(e) => setF({ ...f, [key]: e.target.value })}
          />
        </label>
      ))}
      <label className="block">
        <span className="kicker text-[10px]!">Distance</span>
        <select className="input mt-1" value={f.distance} onChange={(e) => setF({ ...f, distance: e.target.value as Fields["distance"] })}>
          <option value="UNSET">Not sure / unlabelled</option>
          {DISTANCES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <div>
        <span className="kicker text-[10px]!">Operators (optional)</span>
        <div className="flex flex-wrap gap-1 mt-1">
          {OPERATORS.map((op) => (
            <button
              key={op}
              type="button"
              onClick={() => toggleOp(op)}
              className={`btn text-xs! font-mono ${f.operators.includes(op) ? "btn-selected" : ""}`}
            >
              {op}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 pt-2">
        <button className="btn-primary" disabled={!f.name.trim() || !f.pitch.trim()} onClick={() => onSave(f)}>
          Save
        </button>
        <button className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
