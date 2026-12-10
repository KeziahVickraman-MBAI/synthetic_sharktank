import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";

export interface StepProps {
  session: Session;
  onUpdate: (s: Session) => void;
}

// Every request carries the browser's copy of the session (snapshot), so the app keeps
// working when the server has no shared storage (e.g. Vercel without Redis).
let activeRequests = 0;
let lastError: string | null = null; // shown by the progress bar; cleared by the next successful request
const listeners = new Set<() => void>();
export const requestCount = () => activeRequests;
export const serverRequestCount = () => 0;
export const requestError = () => lastError;
let generating: string | null = null; // the output slot being generated right now (AI mode)
export const generatingSlot = () => generating;
export const serverGeneratingSlot = () => null;
export const serverRequestError = () => null;
export const subscribeRequests = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
async function tracked<T>(work: () => Promise<T>): Promise<T> {
  activeRequests++; listeners.forEach(fn => fn());
  try {
    const result = await work();
    lastError = null;
    return result;
  } catch (e) {
    lastError = (e as Error).message || "Something went wrong.";
    throw e;
  } finally { activeRequests--; listeners.forEach(fn => fn()); }
}
export const patch = (s: Session, body: object) => tracked(() => api<Session>("/api/session", "PATCH", { id: s.id, snapshot: s, ...body }));
export const generate = (s: Session, slot: string, ideaId?: string) => {
  generating = slot;
  return tracked(() => api<Session>("/api/generate", "POST", { id: s.id, slot, ideaId, snapshot: s })).finally(() => {
    generating = null;
    listeners.forEach((fn) => fn());
  });
};
