"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { SignInForm } from "@/components/SignIn";
import { Loading, Shell, TicketLogo } from "@/components/ui";
import { liveConfigured, setMode, useApi, useSession } from "@/lib/api";

export default function Home() {
  const api = useApi();
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session.status === "in") router.replace("/groups");
  }, [session.status, router]);

  if (!api || session.status !== "out") return <Loading />;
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
          <SignInForm api={api} onDone={() => router.replace("/groups")} />
        </div>
        {api.mode === "live" && (
          <button className="self-center text-sm text-smoke underline underline-offset-2" onClick={() => setMode("demo")}>
            Just looking? Try the demo with sample data
          </button>
        )}
        {api.mode === "demo" && liveConfigured && (
          <button className="self-center text-sm text-smoke underline underline-offset-2" onClick={() => setMode("live")}>
            Back to sign in
          </button>
        )}
      </main>
    </Shell>
  );
}
