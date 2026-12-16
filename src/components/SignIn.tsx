"use client";

import { useState } from "react";
import { signIn } from "@/lib/demo-db";
import { update } from "@/lib/store";
import { Button, ErrorNote } from "./ui";
import { useAction } from "./useGuard";

export function SignInForm({ onDone, cta = "Continue" }: { onDone: () => void; cta?: string }) {
  const [name, setName] = useState("");
  const { error, run } = useAction();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (run(() => update((db) => signIn(db, name)))) onDone();
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        Your name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="given-name"
          placeholder="e.g. Andre"
          className="rounded-xl border border-line-strong bg-white px-3 py-2.5 text-base font-normal"
        />
      </label>
      <ErrorNote message={error} />
      <Button type="submit">{cta}</Button>
      <p className="text-xs text-smoke">
        In the live app you sign in with an email link, Google or Apple. Demo mode only asks for a name.
      </p>
    </form>
  );
}
