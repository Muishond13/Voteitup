"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { SignInForm } from "@/components/SignIn";
import { Loading, Shell, TicketLogo } from "@/components/ui";
import { useDb } from "@/lib/store";

export default function Home() {
  const db = useDb();
  const router = useRouter();
  useEffect(() => {
    if (db?.currentUserId) router.replace("/groups");
  }, [db, router]);

  if (!db || db.currentUserId) return <Loading />;
  return (
    <Shell>
      <main className="flex flex-1 flex-col justify-center gap-8 px-6 py-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <TicketLogo size={84} />
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Vote it Up</h1>
          <p className="max-w-xs text-smoke">
            Nominate shows and movies with your group, rate them 1 to 10, and let the list decide what you watch next.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <SignInForm onDone={() => router.replace("/groups")} />
        </div>
      </main>
    </Shell>
  );
}
