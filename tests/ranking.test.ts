import { describe, expect, it } from "vitest";
import { groupMean, minVotes, rankNominations, round1, weightedScore } from "../src/lib/ranking";

describe("minVotes", () => {
  it("is at least 3", () => {
    expect(minVotes(1)).toBe(3);
    expect(minVotes(12)).toBe(3);
    expect(minVotes(15)).toBe(3);
  });
  it("is 20% of the group, rounded up, for larger groups", () => {
    expect(minVotes(16)).toBe(4);
    expect(minVotes(50)).toBe(10);
  });
});

describe("weightedScore", () => {
  it("matches the URS worked example (Dune: 9, 8, 9, 9; C = 7.5; 12 members) = 8.2", () => {
    const avg = (9 + 8 + 9 + 9) / 4;
    expect(round1(weightedScore(4, avg, minVotes(12), 7.5))).toBe(8.2);
  });
  it("pulls a single 10 towards the group mean", () => {
    expect(round1(weightedScore(1, 10, 3, 7))).toBe(7.8);
  });
});

describe("rankNominations", () => {
  const item = (id: string, scores: number[], createdAt: number) => ({
    id,
    createdAt,
    ratingCount: scores.length,
    ratingSum: scores.reduce((a, b) => a + b, 0),
  });

  it("ranks by score first", () => {
    const out = rankNominations([item("low", [5, 6], 0), item("high", [9, 9, 9, 9, 9], 2)], 10);
    expect(out.map((x) => x.id)).toEqual(["high", "low"]);
  });

  it("breaks equal scores by more ratings, then earlier nomination", () => {
    const out = rankNominations([item("a", [7, 7], 1), item("c", [7, 7], 0), item("d", [7, 7, 7, 7], 3)], 10);
    expect(out.map((x) => x.id)).toEqual(["d", "c", "a"]);
    expect(out.map((x) => x.rank)).toEqual([1, 2, 3]);
  });

  it("puts unrated titles last, newest first, with no rank", () => {
    const out = rankNominations([item("old", [], 1), item("rated", [6], 2), item("new", [], 5)], 4);
    expect(out.map((x) => x.id)).toEqual(["rated", "new", "old"]);
    expect(out[1]).toMatchObject({ rank: null, groupScore: null, avgRating: null });
  });

  it("groupMean is null with no ratings", () => {
    expect(groupMean([item("x", [], 0)])).toBeNull();
  });
});
