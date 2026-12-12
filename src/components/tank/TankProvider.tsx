"use client";
// Gives every stage page the session and two ways to change it:
//   act(action, payload)  quick changes  -> PATCH /api/tank/session
//   call(path, body)      module routes  -> POST  /api/tank/<path>
// It also runs the housekeeping in BUILD.md section 5.4 (novelty, 3D models), so pages
// never have to remember to ask for them.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { hasShelf } from "../../../config/tank/shelf";
import { api } from "@/lib/client";
import { chatKey } from "@/lib/tank/ask";
import { rememberTank, serverForgets, tankApi } from "@/lib/tank/clientSession";
import { baselineIdeas, type TankSession, type TankStatus } from "@/lib/tank/types";
import { Button } from "@/components/ui/button";
import { Sonar } from "@/components/ui/sonar";

export interface CallOptions {
  /** Name for busy(key). Defaults to the action or the path. */
  key?: string;
  /** Do not show a failure in the shared error bar (the caller shows it itself). */
  quiet?: boolean;
}

export interface TankContextValue {
  session: TankSession;
  /** Which models and which backend are connected. Null until the first check returns. */
  status: TankStatus | null;
  act: (action: string, payload?: Record<string, unknown>, opts?: CallOptions) => Promise<TankSession>;
  call: (path: string, body?: Record<string, unknown>, opts?: CallOptions) => Promise<TankSession>;
  /** True while a request with this key is in flight. */
  busy: (key: string) => boolean;
  busyKeys: string[];
  error: string | null;
  clearError: () => void;
  refresh: () => Promise<void>;
}

const TankContext = createContext<TankContextValue | null>(null);

export function useTank(): TankContextValue {
  const ctx = useContext(TankContext);
  if (!ctx) throw new Error("useTank() must be used inside a /tank/[id] page");
  return ctx;
}

const anyPending = (s: TankSession) => s.runs.some((r) => r.status === "pending");

export function TankProvider({ id, children }: { id: string; children: React.ReactNode }) {
  const [session, setSessionState] = useState<TankSession | null>(null);
  const [status, setStatus] = useState<TankStatus | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState<Record<string, number>>({});

  // Replies can arrive out of order: the newest saved copy always wins.
  const setSession = useCallback((s: TankSession) => {
    rememberTank(s); // the browser's copy can put the session back if the server loses it
    setSessionState((prev) => (!prev || s.updated_at >= prev.updated_at ? s : prev));
  }, []);

  const track = useCallback(async <T,>(key: string, quiet: boolean, work: () => Promise<T>): Promise<T> => {
    setInFlight((m) => ({ ...m, [key]: (m[key] ?? 0) + 1 }));
    try {
      const out = await work();
      if (!quiet) setError(null);
      return out;
    } catch (e) {
      if (!quiet) setError((e as Error).message || "Something went wrong.");
      throw e;
    } finally {
      setInFlight((m) => {
        const next = { ...m, [key]: (m[key] ?? 1) - 1 };
        if (next[key] <= 0) delete next[key];
        return next;
      });
    }
  }, []);

  const act = useCallback<TankContextValue["act"]>(
    (action, payload = {}, opts = {}) =>
      track(opts.key ?? action, !!opts.quiet, async () => {
        const s = await tankApi<TankSession>("/api/tank/session", "PATCH", { id, action, ...payload });
        setSession(s);
        return s;
      }),
    [id, setSession, track],
  );

  const call = useCallback<TankContextValue["call"]>(
    (path, body = {}, opts = {}) =>
      track(opts.key ?? (typeof body.action === "string" ? `${path}:${body.action}` : path), !!opts.quiet, async () => {
        const s = await tankApi<TankSession>(`/api/tank/${path}`, "POST", { id, ...body });
        setSession(s);
        return s;
      }),
    [id, setSession, track],
  );

  const refresh = useCallback(async () => setSession(await tankApi<TankSession>(`/api/tank/session?id=${id}`)), [id, setSession]);

  useEffect(() => {
    let off = false;
    tankApi<TankSession>(`/api/tank/session?id=${id}`)
      .then((s) => !off && setSession(s))
      .catch((e) => !off && setLoadError(e.message));
    api<TankStatus>("/api/tank/status")
      .then((s) => {
        serverForgets(s.shared_storage === false);
        if (!off) setStatus(s);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [id, setSession]);

  // ---------- housekeeping ----------
  const tried = useRef({ novelty: "", shelf: "", cad: new Set<string>(), cadRunning: 0 });

  // A run is pending (for example after a reload): poll until it settles.
  const pending = !!session && anyPending(session);
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => refresh().catch(() => {}), 2000);
    return () => clearInterval(t);
  }, [pending, refresh]);

  useEffect(() => {
    if (!session || anyPending(session)) return;
    const t = tried.current;
    const n = session.ideas.length;

    // 1. Novelty: measure when any idea has no measurement yet (a count alone misses a re-run that
    //    swaps ideas one for one), or when the numbers are the sample session's placeholders.
    //    One attempt per set of ideas, so a failing measurement cannot loop.
    const nov = session.novelty;
    // The AI chat answers are part of the yardstick and of the "vs AI chat" numbers: new ones mean measure again.
    const chat = chatKey(session);
    const measured = !!nov && !nov.engine.startsWith("sample") && session.ideas.every((i) => nov.points[i.id]) && (nov.chat_key ?? "") === chat;
    // An augmented idea keeps its id, so the count of earlier versions is part of the key.
    const attempt = `${nov?.engine ?? ""}|${session.ideas.map((i) => `${i.id}.${i.earlier?.length ?? 0}`).join(",")}|${chat}`;
    if (n > 0 && baselineIdeas(session).length > 0 && !measured && t.novelty !== attempt) {
      t.novelty = attempt;
      call("novelty", {}, { quiet: true }).catch(() => {});
    }

    // 1b. Shelf: once novelty is in, measure any idea that has no shelf point yet (ideas in an
    //     industry with no shelf get a "not covered" point). One attempt per set of ideas, so an
    //     engine that is off cannot loop; a sample copy is re-measured when the engine is back.
    const sh = session.shelf;
    const shelfDone = !!sh && !sh.measured_on && session.ideas.every((i) => sh.points[i.id]);
    const shelfAttempt = `${sh?.engine ?? ""}|${sh?.measured_on ?? ""}|${attempt}`;
    if (measured && n > 0 && session.ideas.some((i) => hasShelf(i.industry)) && !shelfDone && t.shelf !== shelfAttempt) {
      t.shelf = shelfAttempt;
      call("shelf", {}, { quiet: true }).catch(() => {});
    }

    // 2. 3D models for every kept idea, two at a time. An augmented idea gets a new model.
    for (const idea of session.ideas) {
      if (t.cadRunning >= 2) break;
      const cadKey = `${idea.id}.${idea.earlier?.length ?? 0}`;
      if (!idea.shortlisted || idea.model3d || t.cad.has(cadKey)) continue;
      t.cad.add(cadKey);
      t.cadRunning++;
      call("cad", { action: "generate", ideaId: idea.id }, { key: `cad:${idea.id}`, quiet: true })
        .catch(() => {})
        .finally(() => {
          t.cadRunning--;
        });
    }
  }, [session, call]);

  const value = useMemo<TankContextValue | null>(
    () =>
      session && {
        session,
        status,
        act,
        call,
        busy: (key: string) => (inFlight[key] ?? 0) > 0,
        busyKeys: Object.keys(inFlight),
        error,
        clearError: () => setError(null),
        refresh,
      },
    [session, status, act, call, inFlight, error, refresh],
  );

  if (loadError)
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <p className="dt-label">Session not found</p>
        <h1 className="mt-3 text-3xl">This tank is empty.</h1>
        <p className="mt-3 text-mist-hi">{loadError}</p>
        <Button asChild variant="primary" className="mt-8">
          <Link href="/">Back to the surface</Link>
        </Button>
      </div>
    );
  if (!value) return <Sonar label="Opening your tank" className="py-32" />;
  return <TankContext.Provider value={value}>{children}</TankContext.Provider>;
}
