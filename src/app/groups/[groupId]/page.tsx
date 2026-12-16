"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { BottomNav, ErrorNote, Header, Loading, MediaTag, Poster, ScoreBadge, Shell } from "@/components/ui";
import { useGroup } from "@/components/useGuard";
import { useData } from "@/lib/api";
import { minVotes } from "@/lib/ranking";

type Filter = "all" | "movie" | "tv";

export default function RankedListPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const ctx = useGroup(groupId);
  const [filter, setFilter] = useState<Filter>("all");
  const ranked = useData(ctx?.api ?? null, ctx ? `ranked:${groupId}:${ctx.user.id}` : null, (a) => a.rankedList(groupId), groupId);

  if (!ctx || ranked.loading) return <Loading />;
  const { info } = ctx;
  const all = ranked.data ?? [];
  const list = filter === "all" ? all : all.filter((e) => e.title.mediaType === filter);
  const unratedByMe = all.filter((e) => e.myScore === null).length;

  return (
    <Shell nav={<BottomNav groupId={groupId} active="ranked" />}>
      <Header back="/groups" title={info.group.name} />
      <main className="flex flex-col gap-4 px-4 py-4">
        <div className="flex gap-2" role="tablist" aria-label="Filter">
          {(["all", "movie", "tv"] as Filter[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                filter === f ? "bg-ink text-cream" : "border border-line-strong bg-white text-ink"
              }`}
            >
              {f === "all" ? "All" : f === "movie" ? "Movies" : "TV"}
            </button>
          ))}
        </div>

        <ErrorNote message={ranked.error ?? null} />
        {unratedByMe > 0 && (
          <p className="rounded-xl bg-tomato-tint px-3 py-2 text-sm text-tomato-deep">
            You haven&apos;t rated {unratedByMe} title{unratedByMe === 1 ? "" : "s"} yet. Your ratings move the list.
          </p>
        )}

        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="font-display text-lg font-bold">Nothing here yet</p>
            <p className="text-sm text-smoke">Nominate a show or movie to start the list.</p>
            <Link href={`/groups/${groupId}/nominate`} className="rounded-xl bg-tomato px-4 py-2.5 text-sm font-semibold text-white hover:bg-tomato-hover">
              Nominate a title
            </Link>
          </div>
        ) : (
          <ol className="flex flex-col gap-2">
            {list.map((e) => (
              <li key={e.nomination.id}>
                <Link
                  href={`/groups/${groupId}/titles/${e.nomination.id}`}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 hover:border-line-strong"
                >
                  <span className="w-6 text-center font-display text-lg font-bold text-smoke">{e.rank ?? "·"}</span>
                  <Poster title={e.title} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{e.title.title}</p>
                    <MediaTag title={e.title} />
                    <p className="text-xs text-smoke">
                      {e.ratingCount === 0 ? "No ratings yet" : `${e.ratingCount} rating${e.ratingCount === 1 ? "" : "s"}`}
                      {e.myScore !== null ? ` · You: ${e.myScore}` : " · Not rated by you"}
                    </p>
                  </div>
                  <ScoreBadge score={e.groupScore} />
                </Link>
              </li>
            ))}
          </ol>
        )}
        <p className="text-center text-xs text-smoke">
          Score blends each title&apos;s average with the group average until it has {minVotes(info.memberCount)}+ ratings.
        </p>
      </main>
    </Shell>
  );
}
