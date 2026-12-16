"use client";

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { AppError } from "../demo-db";
import { read, subscribeStore } from "../store";
import { demoApi } from "./demo";
import { getSession, liveApi, liveConfigured, subscribeSession } from "./live";
import type { Api, SessionState } from "./types";

export { liveConfigured };
export type * from "./types";

// ---------- Mode: live (Supabase) or demo (sample data in this browser) ----------

const MODE_KEY = "viu-mode";
const modeListeners = new Set<() => void>();

function readMode(): "demo" | "live" {
  if (!liveConfigured) return "demo";
  return window.localStorage.getItem(MODE_KEY) === "demo" ? "demo" : "live";
}

export function setMode(mode: "demo" | "live") {
  window.localStorage.setItem(MODE_KEY, mode);
  modeListeners.forEach((l) => l());
}

function subscribeMode(l: () => void) {
  modeListeners.add(l);
  return () => modeListeners.delete(l);
}

/** The API for the current mode, or null while rendering on the server. */
export function useApi(): Api | null {
  const mode = useSyncExternalStore(subscribeMode, readMode, () => null);
  return mode === null ? null : mode === "live" ? liveApi : demoApi;
}

// ---------- Session ----------

let demoSession: SessionState = { status: "loading" };
function readDemoSession(): SessionState {
  const db = read();
  const p = db.currentUserId ? db.profiles.find((x) => x.id === db.currentUserId) : null;
  const next: SessionState = p ? { status: "in", user: { id: p.id, name: p.name } } : { status: "out" };
  // Return the same object while nothing changed, as useSyncExternalStore requires.
  if (JSON.stringify(next) !== JSON.stringify(demoSession)) demoSession = next;
  return demoSession;
}

const LOADING: SessionState = { status: "loading" };

export function useSession(): SessionState {
  const api = useApi();
  const live = useSyncExternalStore(
    api?.mode === "live" ? subscribeSession : noopSubscribe,
    api?.mode === "live" ? getSession : () => LOADING,
    () => LOADING,
  );
  const demo = useSyncExternalStore(
    api?.mode === "demo" ? subscribeStore : noopSubscribe,
    api?.mode === "demo" ? readDemoSession : () => LOADING,
    () => LOADING,
  );
  if (!api) return LOADING;
  return api.mode === "live" ? live : demo;
}

const noopSubscribe = () => () => {};

// ---------- Data loading ----------

export function errorMessage(e: unknown): string {
  return e instanceof AppError ? e.message : "Something went wrong. Please try again.";
}

/**
 * Loads data for a screen and reloads it whenever it may have changed:
 * after your own changes, and when other members change the group's list.
 */
export function useData<T>(api: Api | null, key: string | null, load: (api: Api) => Promise<T>, groupId: string | null = null) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: string }>({ key: null });
  const run = useEffectEvent((a: Api, k: string, isCurrent: () => boolean) => {
    load(a).then(
      (data) => isCurrent() && setState({ key: k, data }),
      (e) => isCurrent() && setState({ key: k, error: errorMessage(e) }),
    );
  });
  useEffect(() => {
    if (!api || !key) return;
    let alive = true;
    const isCurrent = () => alive;
    run(api, key, isCurrent);
    const unsub = api.subscribe(groupId, () => run(api, key, isCurrent));
    return () => {
      alive = false;
      unsub();
    };
  }, [api, key, groupId]);
  const fresh = state.key === key;
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : undefined, loading: !fresh };
}
