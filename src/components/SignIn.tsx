"use client";

import { useState } from "react";
import type { Api } from "@/lib/api";
import { Button, ErrorNote } from "./ui";
import { useAction } from "./useGuard";

const inputCls = "rounded-xl border border-line-strong bg-white px-3 py-2.5 text-base font-normal";

/** Username + password sign-in and account creation (live), or just a name (demo). */
export function SignInForm({ api, onDone, cta }: { api: Api; onDone: () => void; cta?: string }) {
  const [tab, setTab] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const { error, busy, run } = useAction();

  if (api.mode === "demo") {
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run(() => api.signUp("", "", name))) onDone();
        }}
      >
        <label className="flex flex-col gap-1 text-sm font-medium">
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Andre" className={inputCls} />
        </label>
        <ErrorNote message={error} />
        <Button type="submit" disabled={busy}>{cta ?? "Try the demo"}</Button>
        <p className="text-xs text-smoke">Demo mode only asks for a name. Nothing leaves this browser.</p>
      </form>
    );
  }

  const signingUp = tab === "up";
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 rounded-xl bg-muted p-1" role="tablist">
        {(["in", "up"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-lg py-2 text-sm font-semibold ${tab === t ? "bg-white text-ink shadow-sm" : "text-smoke"}`}
          >
            {t === "in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(() => (signingUp ? api.signUp(username, password, name) : api.signIn(username, password)));
          if (ok) onDone();
        }}
      >
        <label className="flex flex-col gap-1 text-sm font-medium">
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
            maxLength={20}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="e.g. andre_dp"
            className={inputCls}
          />
          {signingUp && <span className="text-xs font-normal text-smoke">3 to 20 characters: letters, numbers or _</span>}
        </label>
        {signingUp && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            Name shown to your group
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" placeholder="e.g. Andre" className={inputCls} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm font-medium">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signingUp ? "new-password" : "current-password"}
            className={inputCls}
          />
          {signingUp && <span className="text-xs font-normal text-smoke">At least 8 characters, with a letter and a number</span>}
        </label>
        <ErrorNote message={error} />
        <Button type="submit" disabled={busy || !username || !password}>
          {busy ? "Please wait…" : cta ?? (signingUp ? "Create account" : "Sign in")}
        </Button>
        {signingUp && (
          <p className="text-xs text-smoke">
            Keep your password safe: there is no email on your account, so a forgotten password can&apos;t be reset yet.
          </p>
        )}
      </form>
    </div>
  );
}
