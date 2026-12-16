"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ErrorNote, Header, Loading, Shell, Wordmark } from "@/components/ui";
import { useAction, useSignedIn } from "@/components/useGuard";
import { useData } from "@/lib/api";
import { resetDemo } from "@/lib/store";

export default function GroupsPage() {
  const ctx = useSignedIn();
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [code, setCode] = useState("");
  const create = useAction();
  const join = useAction();
  const sample = useAction();
  const groups = useData(ctx?.api ?? null, ctx ? `groups:${ctx.user.id}` : null, (a) => a.myGroups());

  if (!ctx || groups.loading) return <Loading />;
  const { api, user } = ctx;
  const list = groups.data ?? [];
  const showDemoInvite = api.mode === "demo" && !list.some((g) => g.group.id === "demo-group");

  const go = async (action: typeof create, fn: () => Promise<string>) => {
    let id = "";
    if (await action.run(async () => { id = await fn(); })) router.push(`/groups/${id}`);
  };

  return (
    <Shell>
      <Header
        title={<Wordmark />}
        action={
          <button
            className="text-sm text-smoke underline-offset-2 hover:underline"
            onClick={async () => {
              await api.signOut();
              router.replace("/");
            }}
          >
            Sign out
          </button>
        }
      />
      <main className="flex flex-col gap-6 px-4 py-5">
        <p className="text-smoke">Hi {user.name}. Pick a group to see what to watch next.</p>
        <ErrorNote message={groups.error ?? null} />

        {showDemoInvite && (
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-tomato bg-white p-4">
            <p className="text-sm text-smoke">Sam invited you to</p>
            <p className="font-display text-2xl font-bold">Friday Film Club</p>
            <p className="text-sm text-smoke">A sample group with 11 members and 6 titles already rated.</p>
            <Button disabled={sample.busy} onClick={() => go(sample, () => api.joinByToken("demo-invite-token"))}>
              Join Friday Film Club
            </Button>
            <ErrorNote message={sample.error} />
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">Your groups</h2>
          {list.length === 0 && <p className="text-sm text-smoke">You are not in a group yet. Join one with a code, or create your own.</p>}
          <ul className="flex flex-col gap-3">
            {list.map((g) => (
              <li key={g.group.id}>
                <Link
                  href={`/groups/${g.group.id}`}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:border-line-strong"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-lg font-bold">{g.group.name}</p>
                    <p className="text-xs text-smoke">
                      {g.memberCount} member{g.memberCount === 1 ? "" : "s"} · {g.titleCount} title{g.titleCount === 1 ? "" : "s"}
                      {g.isAdmin && " · Admin"}
                    </p>
                    {g.top && (
                      <p className="mt-1 truncate text-sm">
                        Top: <span className="font-semibold">{g.top.title}</span> {g.top.score.toFixed(1)}
                      </p>
                    )}
                  </div>
                  <span className="text-smoke" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
          <h2 className="font-display text-lg font-bold">Join with a code</h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              go(join, () => api.joinByCode(code));
            }}
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              placeholder="6-character code"
              aria-label="Invite code"
              autoCapitalize="characters"
              className="min-w-0 flex-1 rounded-xl border border-line-strong px-3 py-2.5 font-mono tracking-widest"
            />
            <Button type="submit" disabled={join.busy || code.trim().length !== 6}>Join</Button>
          </form>
          <ErrorNote message={join.error} />
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
          <h2 className="font-display text-lg font-bold">Create a group</h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              go(create, () => api.createGroup(newName));
            }}
          >
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={60}
              placeholder="e.g. Family movie night"
              aria-label="Group name"
              className="min-w-0 flex-1 rounded-xl border border-line-strong px-3 py-2.5"
            />
            <Button type="submit" disabled={create.busy || !newName.trim()}>Create</Button>
          </form>
          <ErrorNote message={create.error} />
        </section>

        {api.mode === "demo" && (
          <button
            className="self-center text-xs text-smoke underline"
            onClick={() => {
              if (confirm("Reset the demo? This clears everything saved in this browser.")) {
                resetDemo();
                router.replace("/");
              }
            }}
          >
            Reset demo data
          </button>
        )}
      </main>
    </Shell>
  );
}
