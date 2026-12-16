"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { BottomNav, Button, ErrorNote, Header, Loading, Shell } from "@/components/ui";
import { useAction, useGroup } from "@/components/useGuard";
import { useData } from "@/lib/api";
import { MAX_MEMBERS } from "@/lib/demo-db";

export default function SettingsPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const ctx = useGroup(groupId);
  const router = useRouter();
  const { error, busy, run } = useAction();
  const [copied, setCopied] = useState(false);
  const members = useData(ctx?.api ?? null, ctx ? `members:${groupId}:${ctx.user.id}` : null, (a) => a.members(groupId), groupId);

  if (!ctx || members.loading) return <Loading />;
  const { api, user, info } = ctx;
  const { group, isAdmin: admin } = info;
  const list = members.data ?? [];
  // The page only renders in the browser (data loads there), so window is safe here.
  const link = `${window.location.origin}/join/${group.inviteToken}`;

  const leave = async () => {
    if (confirm(`Leave ${group.name}? Your ratings in this group will be deleted.`) &&
        (await run(() => api.removeMember(groupId, user.id)))) {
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
              disabled={busy}
              onClick={() => {
                if (confirm("Make a new code and link? The old ones will stop working.")) run(() => api.resetInvite(groupId));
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
                      disabled={busy}
                      className="rounded-lg px-2 py-1 text-xs text-smoke hover:bg-muted"
                      onClick={() => run(() => api.setRole(groupId, m.userId, m.role === "admin" ? "member" : "admin"))}
                    >
                      {m.role === "admin" ? "Make member" : "Make admin"}
                    </button>
                    <button
                      disabled={busy}
                      className="rounded-lg px-2 py-1 text-xs text-tomato hover:bg-tomato-tint hover:text-tomato-deep"
                      onClick={() => {
                        if (confirm(`Remove ${m.name} from the group?`)) run(() => api.removeMember(groupId, m.userId));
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

        <ErrorNote message={error ?? members.error ?? null} />
        <Button variant="danger" disabled={busy} onClick={leave}>Leave group</Button>
        {admin && (
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              if (confirm(`Delete ${group.name} for everyone? This cannot be undone.`) && (await run(() => api.deleteGroup(groupId)))) {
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
