import { beforeEach, describe, expect, it } from "vitest";
import {
  AppError, MAX_MEMBERS, clearRating, createGroup, joinGroup, members, myGroups, nominate,
  rankedList, rate, removeMember, resetInvite, signIn, withdrawNomination,
} from "../src/lib/demo-db";
import { seedDb } from "../src/lib/seed";
import type { DemoDb } from "../src/lib/types";

let db: DemoDb;
const code = () => db.groups.find((g) => g.id === "demo-group")!.inviteCode;

beforeEach(() => {
  db = signIn(seedDb(), "Andre");
});

describe("groups and invites", () => {
  it("joins the sample group by code, in any letter case, and only once", () => {
    db = joinGroup(db, code().toLowerCase()).db;
    db = joinGroup(db, code()).db;
    expect(members(db, "demo-group")).toHaveLength(12);
  });

  it("joins by invite-link token", () => {
    expect(joinGroup(db, "demo-invite-token").groupId).toBe("demo-group");
  });

  it("refuses a wrong code and an old code after reset", () => {
    expect(() => joinGroup(db, "ZZZZZZ")).toThrow(AppError);
    const old = code();
    db = { ...db, currentUserId: "demo-1" }; // Sam is admin
    db = resetInvite(db, "demo-group");
    db = { ...db, currentUserId: db.profiles.at(-1)!.id };
    expect(() => joinGroup(db, old)).toThrow(AppError);
  });

  it("stops at 50 members", () => {
    let d = db;
    for (let i = 0; i < MAX_MEMBERS - 11; i++) {
      d = signIn(d, `P${i}`);
      d = joinGroup(d, code()).db;
    }
    expect(members(d, "demo-group")).toHaveLength(MAX_MEMBERS);
    d = signIn(d, "One too many");
    expect(() => joinGroup(d, code())).toThrow(/full/);
  });

  it("makes the creator admin, hands over admin on leave, deletes an empty group", () => {
    const r = createGroup(db, "Family");
    db = r.db;
    expect(myGroups(db).find((g) => g.group.id === r.groupId)?.isAdmin).toBe(true);
    const me = db.currentUserId!;
    db = signIn(db, "Kid");
    db = joinGroup(db, db.groups.find((g) => g.id === r.groupId)!.inviteCode).db;
    db = { ...db, currentUserId: me };
    db = removeMember(db, r.groupId, me);
    const left = db.memberships.filter((m) => m.groupId === r.groupId);
    expect(left).toHaveLength(1);
    expect(left[0].role).toBe("admin");
    db = { ...db, currentUserId: left[0].userId };
    db = removeMember(db, r.groupId, left[0].userId);
    expect(db.groups.some((g) => g.id === r.groupId)).toBe(false);
  });

  it("only lets the admin remove other members", () => {
    db = joinGroup(db, code()).db;
    expect(() => removeMember(db, "demo-group", "demo-2")).toThrow(AppError);
  });
});

describe("nominating and rating", () => {
  beforeEach(() => {
    db = joinGroup(db, code()).db;
  });

  it("returns the existing nomination for a duplicate", () => {
    const r = nominate(db, "demo-group", "m-dune2");
    expect(r.existing).toBe(true);
    expect(r.nominationId).toBe("demo-nom-1");
  });

  it("adds a new nomination unranked until it is rated", () => {
    const r = nominate(db, "demo-group", "t-severance", "Trust me");
    db = r.db;
    let entry = rankedList(db, "demo-group").find((e) => e.nomination.id === r.nominationId)!;
    expect(entry.rank).toBeNull();
    expect(entry.nominatorName).toBe("you");
    db = rate(db, r.nominationId, 10);
    entry = rankedList(db, "demo-group").find((e) => e.nomination.id === r.nominationId)!;
    expect(entry.rank).not.toBeNull();
    expect(entry.myScore).toBe(10);
  });

  it("keeps one rating per person, accepts only 1 to 10, and can clear it", () => {
    db = rate(db, "demo-nom-1", 3);
    db = rate(db, "demo-nom-1", 7);
    expect(db.ratings.filter((r) => r.nominationId === "demo-nom-1")).toHaveLength(5);
    expect(() => rate(db, "demo-nom-1", 11)).toThrow(AppError);
    expect(() => rate(db, "demo-nom-1", 0)).toThrow(AppError);
    expect(() => rate(db, "demo-nom-1", 7.5)).toThrow(AppError);
    db = clearRating(db, "demo-nom-1");
    expect(db.ratings.filter((r) => r.nominationId === "demo-nom-1")).toHaveLength(4);
  });

  it("refuses ratings from non-members and hides the list from them", () => {
    const outsider = signIn(db, "Outsider");
    expect(() => rate(outsider, "demo-nom-1", 5)).toThrow(AppError);
    expect(rankedList(outsider, "demo-group")).toEqual([]);
  });

  it("deletes a member's ratings when they leave", () => {
    db = rate(db, "demo-nom-1", 2);
    db = removeMember(db, "demo-group", db.currentUserId!);
    expect(db.ratings.filter((r) => r.nominationId === "demo-nom-1")).toHaveLength(4);
  });

  it("lets only the nominator or admin withdraw, and drops its ratings", () => {
    expect(() => withdrawNomination(db, "demo-nom-1")).toThrow(AppError);
    const sam = { ...db, currentUserId: "demo-1" };
    const after = withdrawNomination(sam, "demo-nom-2");
    expect(after.nominations.some((n) => n.id === "demo-nom-2")).toBe(false);
    expect(after.ratings.some((r) => r.nominationId === "demo-nom-2")).toBe(false);
  });

  it("ranks the sample group with rated titles first and the unrated one last", () => {
    const list = rankedList(db, "demo-group");
    expect(list.at(-1)!.title.title).toBe("Slow Horses");
    expect(list.at(-1)!.rank).toBeNull();
    const scores = list.filter((e) => e.groupScore !== null).map((e) => e.groupScore!);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });
});
