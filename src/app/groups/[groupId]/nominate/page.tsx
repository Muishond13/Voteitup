"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { BottomNav, Button, ErrorNote, Header, Loading, MediaTag, Poster, Shell } from "@/components/ui";
import { useAction, useSignedIn } from "@/components/useGuard";
import { SAMPLE_TITLES, searchTitles } from "@/lib/catalogue";
import { MAX_REASON, nominate } from "@/lib/demo-db";
import { update } from "@/lib/store";
import type { Title } from "@/lib/types";

export default function NominatePage() {
  const { groupId } = useParams<{ groupId: string }>();
  const db = useSignedIn(groupId);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Title | null>(null);
  const [reason, setReason] = useState("");
  const { error, run } = useAction();

  if (!db) return <Loading />;
  const nominated = new Map(
    db.nominations.filter((n) => n.groupId === groupId).map((n) => [n.titleId, n.id]),
  );
  const results = query.trim() ? searchTitles(query) : SAMPLE_TITLES.slice(0, 10);

  const submit = () => {
    if (!picked) return;
    let id = "";
    if (run(() => update((d) => { const r = nominate(d, groupId, picked.id, reason); id = r.nominationId; return r.db; }))) {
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
              <Button className="flex-1" onClick={submit}>Nominate</Button>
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
              {query.trim() ? `${results.length} result${results.length === 1 ? "" : "s"}` : "Popular picks"} · sample catalogue
              (TMDB search is added when the API key is connected)
            </p>
            <ul className="flex flex-col gap-2">
              {results.map((t) => {
                const existing = nominated.get(t.id);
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
            {results.length === 0 && <p className="py-8 text-center text-smoke">No titles match &ldquo;{query}&rdquo;.</p>}
          </>
        )}
      </main>
    </Shell>
  );
}
