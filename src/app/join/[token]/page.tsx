"use client";

import { useParams, useRouter } from "next/navigation";
import { SignInForm } from "@/components/SignIn";
import { Button, ErrorNote, Loading, Shell, TicketLogo } from "@/components/ui";
import { useAction } from "@/components/useGuard";
import { joinGroup } from "@/lib/demo-db";
import { update, useDb } from "@/lib/store";

/** Invite link: /join/<token>. Signs the visitor in if needed, then joins. */
export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const db = useDb();
  const router = useRouter();
  const { error, run } = useAction();

  if (!db) return <Loading />;
  const group = db.groups.find((g) => g.inviteToken === token);

  const join = () => {
    let groupId = "";
    if (run(() => update((d) => { const r = joinGroup(d, token); groupId = r.groupId; return r.db; }))) {
      router.replace(`/groups/${groupId}`);
    }
  };

  return (
    <Shell>
      <main className="flex flex-1 flex-col justify-center gap-6 px-6 py-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <TicketLogo size={64} />
          {group ? (
            <>
              <p className="text-smoke">You&apos;ve been invited to join</p>
              <h1 className="font-display text-3xl font-extrabold">{group.name}</h1>
            </>
          ) : (
            <>
              <h1 className="font-display text-2xl font-bold">This invite link has expired</h1>
              <p className="text-smoke">Ask the group admin for a new link or code.</p>
            </>
          )}
        </div>
        {group && (
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
            {db.currentUserId ? (
              <Button onClick={join}>Join group</Button>
            ) : (
              <SignInForm cta="Sign in and join" onDone={join} />
            )}
            <ErrorNote message={error} />
          </div>
        )}
      </main>
    </Shell>
  );
}
