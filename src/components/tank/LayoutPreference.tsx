"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useStored } from "./ideas/useStored";
import "./workspace-layout.css";
import "./phone-app.css";

const STORAGE_KEY = "tank:workspace-layout";
const MODES = ["auto", "laptop", "phone"] as const;
type LayoutMode = (typeof MODES)[number];
const layoutMode = (value: string | null): LayoutMode =>
  MODES.includes(value as LayoutMode) ? value as LayoutMode : "auto";

/** Below this width, Auto picks the phone app layout. Matches the workspace container rule (767px). */
const NARROW = "(max-width: 767px)";

function subscribeNarrow(cb: () => void) {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/**
 * True when the phone app layout is on: the switch says Phone, or it says Auto on a narrow screen.
 * Laptop never gets it. On the server (and the first client render) it is false, so the desktop
 * markup is what is rendered first; the phone styles themselves are keyed on `html[data-phone-app]`,
 * which the head script (PHONE_APP_SCRIPT) sets before the first paint.
 */
export function usePhoneApp(): boolean {
  const [stored] = useStored("local", STORAGE_KEY);
  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const mode = layoutMode(stored);
  return mode === "phone" || (mode === "auto" && narrow);
}

/** Runs in <head> before the first paint, so a phone never flashes the desktop layout. */
export const PHONE_APP_SCRIPT = `try{var m=localStorage.getItem(${JSON.stringify(STORAGE_KEY)});if(m==="phone"||((m!=="laptop")&&matchMedia(${JSON.stringify(NARROW)}).matches))document.documentElement.setAttribute("data-phone-app","")}catch(e){}`;

/** Keeps `html[data-phone-app]` in step with the switch and the screen size (pages outside a tank too). */
export function PhoneAppFlag() {
  const phone = usePhoneApp();
  // The hydration render sees the server value (false); the head script has already set the flag
  // correctly, so leave it alone until the real value arrives.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  useEffect(() => {
    if (hydrated) document.documentElement.toggleAttribute("data-phone-app", phone);
  }, [phone, hydrated]);
  return null;
}
const noop = () => () => {};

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
