import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";

export interface StepProps {
  session: Session;
  onUpdate: (s: Session) => void;
}

// Every request carries the browser's copy of the session (snapshot), so the app keeps
// working when the server has no shared storage (e.g. Vercel without Redis).
export const patch = (s: Session, body: object) => api<Session>("/api/session", "PATCH", { id: s.id, snapshot: s, ...body });
export const generate = (s: Session, slot: string, ideaId?: string) =>
  api<Session>("/api/generate", "POST", { id: s.id, slot, ideaId, snapshot: s });
