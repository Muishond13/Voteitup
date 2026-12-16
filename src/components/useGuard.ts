"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { errorMessage, useApi, useData, useSession, type Api, type SessionUser } from "@/lib/api";

/** Sends signed-out visitors to the sign-in screen. Returns the API and user once signed in. */
export function useSignedIn(): { api: Api; user: SessionUser } | null {
  const api = useApi();
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session.status === "out") router.replace("/");
  }, [session.status, router]);
  return api && session.status === "in" ? { api, user: session.user } : null;
}

/** As useSignedIn, and also sends people who are not in the group back to their groups. */
export function useGroup(groupId: string) {
  const ctx = useSignedIn();
  const router = useRouter();
  const info = useData(ctx?.api ?? null, ctx ? `group:${groupId}:${ctx.user.id}` : null, (a) => a.groupInfo(groupId), groupId);
  const missing = !info.loading && !info.error && info.data === null;
  useEffect(() => {
    if (missing) router.replace("/groups");
  }, [missing, router]);
  return ctx && info.data ? { ...ctx, info: info.data } : null;
}

/** Runs an action, tracks that it is busy, and turns errors into a message for the screen. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>): Promise<boolean> => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, run, setError };
}
