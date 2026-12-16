"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppError, isMember } from "@/lib/demo-db";
import { useDb } from "@/lib/store";

/** Sends signed-out visitors to the sign-in screen and non-members to their groups. */
export function useSignedIn(groupId?: string) {
  const db = useDb();
  const router = useRouter();
  const signedIn = !!db?.currentUserId;
  const allowed = signedIn && (!groupId || isMember(db!, groupId));
  useEffect(() => {
    if (!db) return;
    if (!signedIn) router.replace("/");
    else if (!allowed) router.replace("/groups");
  }, [db, signedIn, allowed, router]);
  return allowed ? db : null;
}

/** Runs an action and turns an AppError into a message for the screen. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => void) => {
    setError(null);
    try {
      fn();
      return true;
    } catch (e) {
      setError(e instanceof AppError ? e.message : "Something went wrong. Please try again.");
      return false;
    }
  };
  return { error, run, setError };
}
