"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { BottomNav, Button, ErrorNote, Header, Loading, Shell } from "@/components/ui";
import { useAction, useSignedIn } from "@/components/useGuard";
import { deleteGroup, isAdmin, MAX_MEMBERS, members, removeMember, resetInvite, setRole } from "@/lib/demo-db";
import { update } from "@/lib/store";

export default function SettingsPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const db = useSignedIn(groupId);
  const router = useRouter();
  const { error, run } = useAction();
  const [copied, setCopied] = useState(false);

  if (!db) return <Loading />;
  const group = db.groups.find((g) => g.id === groupId)!;
  const admin = isAdmin(db, groupId);
  const list = members(db, groupId);
  // The page only renders in the browser (db is null on the server), so window is safe here.
  const link = `${window.location.origin}/join/${group.inviteToken}`;
  const me = db.currentUserId!;

  const leave = () => {
    if (confirm(`Leave ${group.name}? Your ratings in this group will be deleted.`) &&
        run(() => update((d) => removeMember(d, groupId, me)))) {
      router.replace("/groups");
    }
  };

  return (
    <Shell nav={<BottomNav groupId={groupId} active="settings" />}>
      <Header back={`/groups/${groupId}`} title="Group" />
      <main className="flex flex-col gap-5 px-4 py-5">
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
          <h2 className="font-display text-lg font-bold">Invite people</h2>
          <p className="text-sm text-smoke">Share the code or the link. Anyone with either can join.</p>
          <p className="text-center font-mono text-3xl font-bold tracking-[0.3em]">{group.inviteCode}</p>
          <div className="flex gap-2">
            <input readOnly value={link} aria-label="Invite link" className="min-w-0 flex-1 rounded-xl border border-line-strong bg-muted px-3 py-2 text-xs" />
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* clipboard blocked: the link is still selectable */
                }
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          {admin && (
            <Button
              variant="secondary"
              onClick={() => {
                if (confirm("Make a new code and link? The old ones will stop working.")) run(() => update((d) => resetInvite(d, groupId)));
              }}
            >
              Reset code and link
            </Button>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
          <h2 className="font-display text-lg font-bold">
            Members <span className="text-sm font-normal text-smoke">{list.length} of {MAX_MEMBERS}</span>
          </h2>
          <ul className="flex flex-col divide-y divide-line">
            {list.map((m) => (
              <li key={m.userId} className="flex items-center gap-3 py-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted font-semibold">{m.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{m.name}{m.isMe && " (you)"}</p>
                  {m.role === "admin" && <p className="text-xs text-smoke">Admin</p>}
                </div>
                {admin && !m.isMe && (
                  <div className="flex gap-1">
                    <button
                      className="rounded-lg px-2 py-1 text-xs text-smoke hover:bg-muted"
                      onClick={() => run(() => update((d) => setRole(d, groupId, m.userId, m.role === "admin" ? "member" : "admin")))}
                    >
                      {m.role === "admin" ? "Make member" : "Make admin"}
                    </button>
                    <button
                      className="rounded-lg px-2 py-1 text-xs text-tomato hover:bg-tomato-tint hover:text-tomato-deep"
                      onClick={() => {
                        if (confirm(`Remove ${m.name} from the group?`)) run(() => update((d) => removeMember(d, groupId, m.userId)));
                      }}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>

        <ErrorNote message={error} />
        <Button variant="danger" onClick={leave}>Leave group</Button>
        {admin && (
          <Button
            variant="danger"
            onClick={() => {
              if (confirm(`Delete ${group.name} for everyone? This cannot be undone.`) && run(() => update((d) => deleteGroup(d, groupId)))) {
                router.replace("/groups");
              }
            }}
          >
            Delete group
          </Button>
        )}
      </main>
    </Shell>
  );
}
