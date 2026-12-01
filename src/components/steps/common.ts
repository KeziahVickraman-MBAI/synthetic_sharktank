import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";

export interface StepProps {
  session: Session;
  onUpdate: (s: Session) => void;
}

// Every request carries the browser's copy of the session (snapshot), so the app keeps
// working when the server has no shared storage (e.g. Vercel without Redis).
let activeRequests = 0;
const listeners = new Set<() => void>();
export const requestCount = () => activeRequests;
export const serverRequestCount = () => 0;
export const subscribeRequests = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
async function tracked<T>(work: () => Promise<T>): Promise<T> {
  activeRequests++; listeners.forEach(fn => fn());
  try { return await work(); }
  finally { activeRequests--; listeners.forEach(fn => fn()); }
}
export const patch = (s: Session, body: object) => tracked(() => api<Session>("/api/session", "PATCH", { id: s.id, snapshot: s, ...body }));
export const generate = (s: Session, slot: string, ideaId?: string) =>
  tracked(() => api<Session>("/api/generate", "POST", { id: s.id, slot, ideaId, snapshot: s }));
