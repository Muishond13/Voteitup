import { findTitle } from "./catalogue";
import { emptyDb, newInviteCode } from "./demo-db";
import type { DemoDb, Rating } from "./types";

export const DEMO_INVITE_CODE_KEY = "demoInviteCode";

/**
 * A sample group so the demo has something to rank: Friday Film Club with
 * 11 members, 6 nominated titles and their ratings. The person trying the app
 * joins it as the 12th member from the invite screen.
 */
export function seedDb(now = Date.now()): DemoDb {
  const db = emptyDb();
  const names = ["Sam", "Lee", "Tumi", "Kim", "Thabo", "Ayesha", "Pieter", "Naledi", "Josh", "Zanele", "Ruan"];
  db.profiles = names.map((name, i) => ({ id: `demo-${i + 1}`, name }));

  const day = 86_400_000;
  db.groups = [
    {
      id: "demo-group",
      name: "Friday Film Club",
      inviteCode: newInviteCode(new Set()),
      inviteToken: "demo-invite-token",
      createdBy: "demo-1",
      createdAt: now - 30 * day,
    },
  ];
  db.memberships = db.profiles.map((p, i) => ({
    groupId: "demo-group",
    userId: p.id,
    role: i === 0 ? "admin" : "member",
    joinedAt: now - (30 - i) * day,
  }));

  const noms: [string, string, string, number[]][] = [
    ["m-dune2", "demo-1", "Needs the biggest screen we've got. Who's in for Friday?", [9, 8, 9, 9]],
    ["t-shogun", "demo-2", "", [8, 9, 8, 9, 8, 8]],
    ["t-bear", "demo-3", "Short episodes, perfect for weeknights.", [8, 7, 8, 9, 8, 8, 7, 9, 8]],
    ["m-oppenheimer", "demo-5", "", [8, 8, 7, 9, 8]],
    ["m-pastlives", "demo-4", "Quiet and beautiful.", [8, 8]],
    ["t-slowhorses", "demo-1", "", []],
  ];
  db.titles = noms.map(([titleId]) => findTitle(titleId)!);
  db.nominations = noms.map(([titleId, by, reason], i) => ({
    id: `demo-nom-${i + 1}`,
    groupId: "demo-group",
    titleId,
    nominatedBy: by,
    reason,
    status: "active",
    createdAt: now - (20 - i * 3) * day,
  }));
  const ratings: Rating[] = [];
  noms.forEach(([, , , scores], i) =>
    scores.forEach((score, j) =>
      ratings.push({ nominationId: `demo-nom-${i + 1}`, userId: `demo-${((i + j) % 11) + 1}`, score, updatedAt: now - day }),
    ),
  );
  db.ratings = ratings;
  return db;
}
