"use client";

import { useParams, useRouter } from "next/navigation";
import { SignInForm } from "@/components/SignIn";
import { Button, ErrorNote, Loading, Shell, TicketLogo } from "@/components/ui";
import { useAction } from "@/components/useGuard";
import { useApi, useData, useSession } from "@/lib/api";

/** Invite link: /join/<token>. Signs the visitor in if needed, then joins. */
export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const api = useApi();
  const session = useSession();
  const router = useRouter();
  const { error, busy, run } = useAction();
  const preview = useData(api, `invite:${token}`, (a) => a.invitePreview(token));

  if (!api || session.status === "loading" || preview.loading) return <Loading />;
  const group = preview.data;

  const join = async () => {
    let groupId = "";
    if (await run(async () => { groupId = await api.joinByToken(token); })) router.replace(`/groups/${groupId}`);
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
              <p className="text-sm text-smoke">{group.memberCount} member{group.memberCount === 1 ? "" : "s"}</p>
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
            {session.status === "in" ? (
              <Button onClick={join} disabled={busy}>Join group</Button>
            ) : (
              <SignInForm api={api} cta="Continue and join" onDone={join} />
            )}
            <ErrorNote message={error} />
          </div>
        )}
      </main>
    </Shell>
  );
}
