"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ErrorNote, Header, Loading, Shell, Wordmark } from "@/components/ui";
import { useAction, useSignedIn } from "@/components/useGuard";
import { createGroup, isMember, joinGroup, myGroups, signOut } from "@/lib/demo-db";
import { resetDemo, update } from "@/lib/store";
import type { DemoDb } from "@/lib/types";

export default function GroupsPage() {
  const db = useSignedIn();
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [code, setCode] = useState("");
  const create = useAction();
  const join = useAction();

  if (!db) return <Loading />;
  const groups = myGroups(db);
  const me = db.profiles.find((p) => p.id === db.currentUserId);
  const demo = db.groups.find((g) => g.id === "demo-group");
  const showDemoInvite = demo && !isMember(db, demo.id);

  const go = (fn: (d: DemoDb) => { db: DemoDb; groupId: string }, action: ReturnType<typeof useAction>) => {
    let id = "";
    if (action.run(() => update((d) => { const r = fn(d); id = r.groupId; return r.db; }))) router.push(`/groups/${id}`);
  };

  return (
    <Shell>
      <Header
        title={<Wordmark />}
        action={
          <button
            className="text-sm text-smoke underline-offset-2 hover:underline"
            onClick={() => {
              update(signOut);
              router.replace("/");
            }}
          >
            Sign out
          </button>
        }
      />
      <main className="flex flex-col gap-6 px-4 py-5">
        <p className="text-smoke">Hi {me?.name}. Pick a group to see what to watch next.</p>

        {showDemoInvite && (
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-tomato bg-white p-4">
            <p className="text-sm text-smoke">Sam invited you to</p>
            <p className="font-display text-2xl font-bold">{demo.name}</p>
            <p className="text-sm text-smoke">
              Invite code <span className="font-mono font-semibold tracking-widest text-ink">{demo.inviteCode}</span>
            </p>
            <Button onClick={() => go((d) => joinGroup(d, demo.inviteCode), join)}>Join Friday Film Club</Button>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">Your groups</h2>
          {groups.length === 0 && <p className="text-sm text-smoke">You are not in a group yet. Join one or create your own.</p>}
          <ul className="flex flex-col gap-3">
            {groups.map((g) => (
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
              go((d) => joinGroup(d, code), join);
            }}
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              placeholder="6-character code"
              aria-label="Invite code"
              className="min-w-0 flex-1 rounded-xl border border-line-strong px-3 py-2.5 font-mono tracking-widest"
            />
            <Button type="submit" disabled={code.trim().length !== 6}>Join</Button>
          </form>
          <ErrorNote message={join.error} />
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
          <h2 className="font-display text-lg font-bold">Create a group</h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              go((d) => createGroup(d, newName), create);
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
            <Button type="submit" disabled={!newName.trim()}>Create</Button>
          </form>
          <ErrorNote message={create.error} />
        </section>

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
      </main>
    </Shell>
  );
}
