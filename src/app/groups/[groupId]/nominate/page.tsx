"use client";

import { useParams, useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { BottomNav, Button, ErrorNote, Header, Loading, MediaTag, Poster, Shell } from "@/components/ui";
import { useAction, useGroup } from "@/components/useGuard";
import { useData } from "@/lib/api";
import { MAX_REASON } from "@/lib/demo-db";
import type { Title } from "@/lib/types";

export default function NominatePage() {
  const { groupId } = useParams<{ groupId: string }>();
  const ctx = useGroup(groupId);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim());
  const [picked, setPicked] = useState<Title | null>(null);
  const [reason, setReason] = useState("");
  const { error, busy, run } = useAction();
  const api = ctx?.api ?? null;
  const results = useData(api, ctx ? `search:${q}` : null, (a) => a.searchTitles(q));
  const nominated = useData(api, ctx ? `nominated:${groupId}` : null, (a) => a.nominatedTitles(groupId), groupId);

  if (!ctx) return <Loading />;
  const list = results.data ?? [];
  const onList = nominated.data ?? new Map<string, string>();

  const submit = async () => {
    if (!picked) return;
    let id = "";
    if (await run(async () => { id = (await ctx.api.nominate(groupId, picked.id, reason)).nominationId; })) {
      router.push(`/groups/${groupId}/titles/${id}`);
    }
  };

  return (
    <Shell nav={<BottomNav groupId={groupId} active="nominate" />}>
      <Header back={picked ? undefined : `/groups/${groupId}`} title="Nominate" />
      <main className="flex flex-col gap-4 px-4 py-4">
        {picked ? (
          <section className="flex flex-col gap-4">
            <div className="flex gap-3 rounded-2xl border border-line bg-white p-3">
              <Poster title={picked} />
              <div className="min-w-0">
                <p className="font-semibold">{picked.title}</p>
                <MediaTag title={picked} />
                <p className="mt-1 line-clamp-2 text-sm text-smoke">{picked.synopsis}</p>
              </div>
            </div>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Why should the group watch it? (optional)
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value.slice(0, MAX_REASON))}
                rows={3}
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-base font-normal"
              />
              <span className="self-end text-xs font-normal text-smoke">{reason.length}/{MAX_REASON}</span>
            </label>
            <ErrorNote message={error} />
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setPicked(null)}>Back</Button>
              <Button className="flex-1" disabled={busy} onClick={submit}>Nominate</Button>
            </div>
          </section>
        ) : (
          <>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies and TV shows"
              aria-label="Search titles"
              autoFocus
              className="rounded-xl border border-line-strong bg-white px-3 py-2.5 text-base"
            />
            <p className="text-xs text-smoke">
              {q ? `${list.length} result${list.length === 1 ? "" : "s"}` : "Popular picks"} · sample catalogue
              (TMDB search is added when TMDB is connected)
            </p>
            <ErrorNote message={results.error ?? null} />
            <ul className="flex flex-col gap-2">
              {list.map((t) => {
                const existing = onList.get(t.id);
                return (
                  <li key={t.id}>
                    <button
                      onClick={() => (existing ? router.push(`/groups/${groupId}/titles/${existing}`) : setPicked(t))}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left hover:border-line-strong"
                    >
                      <Poster title={t} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{t.title}</p>
                        <MediaTag title={t} />
                      </div>
                      {existing ? (
                        <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-smoke">On the list</span>
                      ) : (
                        <span className="text-xl text-tomato" aria-hidden="true">+</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {!results.loading && q && list.length === 0 && (
              <p className="py-8 text-center text-smoke">No titles match &ldquo;{q}&rdquo;.</p>
            )}
          </>
        )}
      </main>
    </Shell>
  );
}
