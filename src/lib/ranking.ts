/**
 * Group ranking, as specified in URS REV CL5 and database design REV CL1.
 *
 *   score = v/(v+m) * R + m/(v+m) * C
 *
 * v = number of ratings, R = the title's average rating,
 * m = max(3, ceil(20% of group members)),
 * C = mean of all ratings across the group's active titles.
 */

export interface RankInput {
  id: string;
  ratingCount: number;
  ratingSum: number;
  createdAt: number;
}

export interface Ranked {
  avgRating: number | null;
  groupScore: number | null;
  rank: number | null;
}

export function minVotes(memberCount: number): number {
  return Math.max(3, Math.ceil(0.2 * memberCount));
}

export function groupMean(items: RankInput[]): number | null {
  let sum = 0;
  let count = 0;
  for (const i of items) {
    sum += i.ratingSum;
    count += i.ratingCount;
  }
  return count === 0 ? null : sum / count;
}

export function weightedScore(v: number, r: number, m: number, c: number): number {
  return (v / (v + m)) * r + (m / (v + m)) * c;
}

/** Rounds to one decimal place for display (8.25 -> 8.3). */
export function round1(x: number): number {
  return Math.round((x + Number.EPSILON) * 10) / 10;
}

/**
 * Returns the items in ranked order. Rated titles come first by score, then by
 * more ratings, then by earlier nomination. Unrated titles follow, newest first,
 * with no rank.
 */
export function rankNominations<T extends RankInput>(items: T[], memberCount: number): (T & Ranked)[] {
  const m = minVotes(memberCount);
  const c = groupMean(items);

  const withScore = items.map((i) => {
    const avg = i.ratingCount > 0 ? i.ratingSum / i.ratingCount : null;
    const exact = avg !== null && c !== null ? weightedScore(i.ratingCount, avg, m, c) : null;
    return { item: i, avg, exact };
  });

  const rated = withScore
    .filter((x) => x.exact !== null)
    .sort(
      (a, b) =>
        (b.exact as number) - (a.exact as number) ||
        b.item.ratingCount - a.item.ratingCount ||
        a.item.createdAt - b.item.createdAt,
    );
  const unrated = withScore
    .filter((x) => x.exact === null)
    .sort((a, b) => b.item.createdAt - a.item.createdAt);

  return [
    ...rated.map((x, idx) => ({
      ...x.item,
      avgRating: x.avg === null ? null : round1(x.avg),
      groupScore: round1(x.exact as number),
      rank: idx + 1,
    })),
    ...unrated.map((x) => ({ ...x.item, avgRating: null, groupScore: null, rank: null })),
  ];
}
