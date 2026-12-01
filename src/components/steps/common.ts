import { api } from "@/lib/client";
import type { Session } from "@/lib/schemas";

export interface StepProps {
  session: Session;
  onUpdate: (s: Session) => void;
}

export const patch = (s: Session, body: object) => api<Session>("/api/session", "PATCH", { id: s.id, ...body });
export const generate = (s: Session, slot: string, ideaId?: string) => api<Session>("/api/generate", "POST", { id: s.id, slot, ideaId });
