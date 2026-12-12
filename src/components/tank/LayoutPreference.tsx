"use client";

import { useEffect, type ReactNode } from "react";
import { useStored } from "./ideas/useStored";
import "./workspace-layout.css";

const STORAGE_KEY = "tank:workspace-layout";
const MODES = ["auto", "laptop", "phone"] as const;
type LayoutMode = (typeof MODES)[number];
const layoutMode = (value: string | null): LayoutMode =>
  MODES.includes(value as LayoutMode) ? value as LayoutMode : "auto";

/** A workspace-sized container lets Phone work even in a wide browser window. */
export function LayoutFrame({ children }: { children: ReactNode }) {
  const [stored] = useStored("local", STORAGE_KEY);
  const mode = layoutMode(stored);
  useEffect(() => {
    document.documentElement.dataset.workspaceLayout = mode;
    return () => { delete document.documentElement.dataset.workspaceLayout; };
  }, [mode]);
  return <div className="tank-workspace" data-layout={mode}>{children}</div>;
}

export function LayoutPreference() {
  const [stored, setStored] = useStored("local", STORAGE_KEY);
  return (
    <label className="workspace-layout-choice">
      <span className="sr-only">Optimize layout for</span>
      <select aria-label="Optimize layout for" value={layoutMode(stored)} onChange={e => setStored(e.target.value)}>
        <option value="auto">Layout: Auto</option>
        <option value="laptop">Laptop</option>
        <option value="phone">Phone</option>
      </select>
    </label>
  );
}
