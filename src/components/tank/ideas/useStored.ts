"use client";
// A string kept in the browser's localStorage or sessionStorage, read through useSyncExternalStore
// so the server render (no storage) and the first client render agree. Every access is guarded:
// when storage is blocked or full, the value lives in memory for this page and the screen still works.
import { useCallback, useSyncExternalStore } from "react";

type Kind = "local" | "session";

const memory = new Map<string, string | null>();
const listeners = new Set<() => void>();

function storageOf(kind: Kind): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function read(kind: Kind, key: string): string | null {
  const mk = `${kind}:${key}`;
  if (memory.has(mk)) return memory.get(mk) ?? null;
  try {
    return storageOf(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

export function useStored(kind: Kind, key: string): [string | null, (value: string | null) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(kind, key),
    () => null,
  );
  const set = useCallback(
    (v: string | null) => {
      memory.set(`${kind}:${key}`, v);
      try {
        const s = storageOf(kind);
        if (v === null) s?.removeItem(key);
        else s?.setItem(key, v);
      } catch {
        // Storage refused: the in-memory copy above keeps the screen right until the page reloads.
      }
      listeners.forEach((l) => l());
    },
    [kind, key],
  );
  return [value, set];
}
