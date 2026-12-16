"use client";

/**
 * Demo-mode store: keeps the DemoDb in the browser's localStorage and shares
 * it with every open tab, so ratings in one tab re-rank the list in another
 * (standing in for Supabase Realtime until it is connected).
 */
import { useSyncExternalStore } from "react";
import { seedDb } from "./seed";
import type { DemoDb } from "./types";

const KEY = "viu-demo-v1";
const listeners = new Set<() => void>();
let cache: DemoDb | null = null;

/** The current demo data (browser only). */
export function read(): DemoDb {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDb;
      if (parsed.version === 1) {
        cache = parsed;
        return cache;
      }
    }
  } catch {
    // Corrupt or blocked storage: start again from the sample data.
  }
  cache = seedDb();
  save(cache);
  return cache;
}

function save(db: DemoDb) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // Storage full or blocked: keep working in memory.
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function subscribeStore(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current database, or null while rendering on the server. */
export function useDb(): DemoDb | null {
  return useSyncExternalStore(subscribeStore, read, () => null);
}

export function update(fn: (db: DemoDb) => DemoDb) {
  const next = fn(read());
  cache = next;
  save(next);
  emit();
}

export function resetDemo() {
  cache = seedDb();
  save(cache);
  emit();
}
