"use client";

import { useParams, useRouter } from "next/navigation";
import { BottomNav, Button, ErrorNote, Header, Loading, MediaTag, Poster, ScoreBadge, Shell } from "@/components/ui";
import { useAction, useGroup } from "@/components/useGuard";
import { useData } from "@/lib/api";

export default function TitlePage() {
  const { groupId, nominationId } = useParams<{ groupId: string; nominationId: string }>();
  const ctx = useGroup(groupId);
  const router = useRouter();
  const { error, busy, run } = useAction();
  const ranked = useData(ctx?.api ?? null, ctx ? `ranked:${groupId}:${ctx.user.id}` : null, (a) => a.rankedList(groupId), groupId);

  if (!ctx || ranked.loading) return <Loading />;
  const { api, user, info } = ctx;
  const entry = ranked.data?.find((e) => e.nomination.id === nominationId);
  const back = `/groups/${groupId}`;

  if (!entry)
    return (
      <Shell nav={<BottomNav groupId={groupId} active="ranked" />}>
        <Header back={back} title="Not found" />
        <p className="p-6 text-smoke">{ranked.error ?? "This title has been removed from the list."}</p>
      </Shell>
    );

  const { title, nomination } = entry;
  const canRemove = nomination.nominatedBy === user.id || info.isAdmin;

  return (
    <Shell nav={<BottomNav groupId={groupId} active="ranked" />}>
      <Header back={back} title={title.title} />
      <main className="flex flex-col gap-5 px-4 py-5">
        <div className="flex gap-4">
          <Poster title={title} size="lg" />
          <div className="flex flex-col gap-2">
            <MediaTag title={title} />
            <p className="text-sm text-smoke">{title.genres.join(" · ")}</p>
            <div className="flex items-center gap-3">
              <ScoreBadge score={entry.groupScore} size="lg" />
              <div className="text-sm">
                <p className="font-semibold">{entry.rank ? `#${entry.rank} in the group` : "Not ranked yet"}</p>
                <p className="text-smoke">
                  {entry.ratingCount} rating{entry.ratingCount === 1 ? "" : "s"}
                  {entry.avgRating !== null && ` · avg ${entry.avgRating.toFixed(1)}`}
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed">{title.synopsis}</p>

        <section className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs text-smoke">Nominated by {entry.nominatorName}</p>
          {nomination.reason && <p className="mt-1 italic">&ldquo;{nomination.reason}&rdquo;</p>}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4" aria-labelledby="rate-h">
          <div className="flex items-baseline justify-between">
            <h2 id="rate-h" className="font-display text-lg font-bold">Your rating</h2>
            <span className="text-sm text-smoke">{entry.myScore ? `${entry.myScore} / 10` : "Tap a number"}</span>
          </div>
          <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Rating from 1 to 10">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
              const on = entry.myScore !== null && n <= entry.myScore;
              return (
                <button
                  key={n}
                  role="radio"
                  aria-checked={entry.myScore === n}
                  aria-label={`${n} out of 10`}
                  disabled={busy}
                  onClick={() => run(() => api.rate(nominationId, n))}
                  className={`h-11 rounded-xl font-display text-lg font-bold ${
                    on ? "bg-popcorn text-ink" : "border border-line-strong bg-white text-ink hover:bg-muted"
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-smoke">Only you can see your own rating. The group sees the combined score.</p>
          {entry.myScore !== null && (
            <Button variant="secondary" disabled={busy} onClick={() => run(() => api.clearRating(nominationId))}>
              Remove my rating
            </Button>
          )}
          <ErrorNote message={error} />
        </section>

        {canRemove && (
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              if (confirm(`Remove ${title.title} from the list? Its ratings will be deleted.`) &&
                  (await run(() => api.withdrawNomination(nominationId)))) {
                router.replace(back);
              }
            }}
          >
            Remove from list
          </Button>
        )}
      </main>
    </Shell>
  );
}
