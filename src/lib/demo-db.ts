/**
 * Demo-mode data layer. Every rule here mirrors the database design REV CL1
 * (supabase/migrations/0001_schema.sql), so the app behaves the same when it is
 * switched to Supabase. Functions are pure: they take a DemoDb and return a new one.
 */
import { findTitle } from "./catalogue";
import { rankNominations, type Ranked } from "./ranking";
import type { DemoDb, Group, Membership, Nomination, Profile, Title } from "./types";

export const MAX_MEMBERS = 50;
export const MAX_REASON = 280;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class AppError extends Error {}

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export function newInviteCode(taken: Set<string>): string {
  for (;;) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => CODE_ALPHABET[b % 32]).join("");
    if (!taken.has(code)) return code;
  }
}

export function emptyDb(): DemoDb {
  return { version: 1, currentUserId: null, profiles: [], groups: [], memberships: [], titles: [], nominations: [], ratings: [] };
}

function me(db: DemoDb): string {
  if (!db.currentUserId) throw new AppError("Please sign in first.");
  return db.currentUserId;
}

export function isMember(db: DemoDb, groupId: string, userId = db.currentUserId): boolean {
  return db.memberships.some((m) => m.groupId === groupId && m.userId === userId);
}

export function isAdmin(db: DemoDb, groupId: string, userId = db.currentUserId): boolean {
  return db.memberships.some((m) => m.groupId === groupId && m.userId === userId && m.role === "admin");
}

function requireMember(db: DemoDb, groupId: string) {
  if (!isMember(db, groupId)) throw new AppError("You are not a member of this group.");
}

// ---------- Accounts ----------

export function signIn(db: DemoDb, name: string): DemoDb {
  const clean = name.trim().slice(0, 40);
  if (!clean) throw new AppError("Please enter your name.");
  const profile: Profile = { id: uid(), name: clean };
  return { ...db, profiles: [...db.profiles, profile], currentUserId: profile.id };
}

export function signOut(db: DemoDb): DemoDb {
  return { ...db, currentUserId: null };
}

// ---------- Groups ----------

export function createGroup(db: DemoDb, name: string): { db: DemoDb; groupId: string } {
  const userId = me(db);
  const clean = name.trim().slice(0, 60);
  if (!clean) throw new AppError("Please give the group a name.");
  const group: Group = {
    id: uid(),
    name: clean,
    inviteCode: newInviteCode(new Set(db.groups.map((g) => g.inviteCode))),
    inviteToken: uid(),
    createdBy: userId,
    createdAt: Date.now(),
  };
  const membership: Membership = { groupId: group.id, userId, role: "admin", joinedAt: Date.now() };
  return { db: { ...db, groups: [...db.groups, group], memberships: [...db.memberships, membership] }, groupId: group.id };
}

/** Joins by 6-character code or invite-link token. Joining twice is harmless. */
export function joinGroup(db: DemoDb, codeOrToken: string, userId = me(db)): { db: DemoDb; groupId: string } {
  const key = codeOrToken.trim();
  const group = db.groups.find((g) => g.inviteCode === key.toUpperCase() || g.inviteToken === key);
  if (!group) throw new AppError("That code is not valid or has expired.");
  if (isMember(db, group.id, userId)) return { db, groupId: group.id };
  const count = db.memberships.filter((m) => m.groupId === group.id).length;
  if (count >= MAX_MEMBERS) throw new AppError(`This group is full (${MAX_MEMBERS} members).`);
  const membership: Membership = { groupId: group.id, userId, role: "member", joinedAt: Date.now() };
  return { db: { ...db, memberships: [...db.memberships, membership] }, groupId: group.id };
}

export function resetInvite(db: DemoDb, groupId: string): DemoDb {
  if (!isAdmin(db, groupId)) throw new AppError("Only the group admin can reset the invite.");
  const taken = new Set(db.groups.map((g) => g.inviteCode));
  return {
    ...db,
    groups: db.groups.map((g) => (g.id === groupId ? { ...g, inviteCode: newInviteCode(taken), inviteToken: uid() } : g)),
  };
}

/** A member leaves (or the admin removes them). Mirrors the on_member_leave trigger. */
export function removeMember(db: DemoDb, groupId: string, userId: string): DemoDb {
  const actor = me(db);
  if (actor !== userId && !isAdmin(db, groupId)) throw new AppError("Only the group admin can remove members.");
  if (!isMember(db, groupId, userId)) return db;

  const groupNoms = new Set(db.nominations.filter((n) => n.groupId === groupId).map((n) => n.id));
  let memberships = db.memberships.filter((m) => !(m.groupId === groupId && m.userId === userId));
  const ratings = db.ratings.filter((r) => !(r.userId === userId && groupNoms.has(r.nominationId)));
  const remaining = memberships.filter((m) => m.groupId === groupId);

  if (remaining.length === 0) {
    return deleteGroupData({ ...db, memberships, ratings }, groupId);
  }
  if (!remaining.some((m) => m.role === "admin")) {
    const oldest = [...remaining].sort((a, b) => a.joinedAt - b.joinedAt)[0];
    memberships = memberships.map((m) =>
      m.groupId === groupId && m.userId === oldest.userId ? { ...m, role: "admin" } : m,
    );
  }
  return { ...db, memberships, ratings };
}

export function setRole(db: DemoDb, groupId: string, userId: string, role: "admin" | "member"): DemoDb {
  if (!isAdmin(db, groupId)) throw new AppError("Only the group admin can change roles.");
  const next = db.memberships.map((m) => (m.groupId === groupId && m.userId === userId ? { ...m, role } : m));
  if (!next.some((m) => m.groupId === groupId && m.role === "admin")) throw new AppError("A group needs at least one admin.");
  return { ...db, memberships: next };
}

function deleteGroupData(db: DemoDb, groupId: string): DemoDb {
  const noms = new Set(db.nominations.filter((n) => n.groupId === groupId).map((n) => n.id));
  return {
    ...db,
    groups: db.groups.filter((g) => g.id !== groupId),
    memberships: db.memberships.filter((m) => m.groupId !== groupId),
    nominations: db.nominations.filter((n) => n.groupId !== groupId),
    ratings: db.ratings.filter((r) => !noms.has(r.nominationId)),
  };
}

export function deleteGroup(db: DemoDb, groupId: string): DemoDb {
  if (!isAdmin(db, groupId)) throw new AppError("Only the group admin can delete the group.");
  return deleteGroupData(db, groupId);
}

// ---------- Nominations ----------

export function nominate(
  db: DemoDb,
  groupId: string,
  titleId: string,
  reason = "",
): { db: DemoDb; nominationId: string; existing: boolean } {
  const userId = me(db);
  requireMember(db, groupId);
  const existing = db.nominations.find((n) => n.groupId === groupId && n.titleId === titleId);
  if (existing) return { db, nominationId: existing.id, existing: true };
  if (reason.length > MAX_REASON) throw new AppError(`Keep the reason to ${MAX_REASON} characters.`);

  let titles = db.titles;
  if (!titles.some((t) => t.id === titleId)) {
    const t = findTitle(titleId);
    if (!t) throw new AppError("Title not found.");
    titles = [...titles, t];
  }
  const nomination: Nomination = {
    id: uid(),
    groupId,
    titleId,
    nominatedBy: userId,
    reason: reason.trim(),
    status: "active",
    createdAt: Date.now(),
  };
  return { db: { ...db, titles, nominations: [...db.nominations, nomination] }, nominationId: nomination.id, existing: false };
}

export function withdrawNomination(db: DemoDb, nominationId: string): DemoDb {
  const userId = me(db);
  const n = db.nominations.find((x) => x.id === nominationId);
  if (!n) return db;
  if (n.nominatedBy !== userId && !isAdmin(db, n.groupId)) throw new AppError("Only the nominator or the admin can remove this.");
  return {
    ...db,
    nominations: db.nominations.filter((x) => x.id !== nominationId),
    ratings: db.ratings.filter((r) => r.nominationId !== nominationId),
  };
}

// ---------- Ratings ----------

export function rate(db: DemoDb, nominationId: string, score: number, userId = me(db)): DemoDb {
  if (!Number.isInteger(score) || score < 1 || score > 10) throw new AppError("Ratings are whole numbers from 1 to 10.");
  const n = db.nominations.find((x) => x.id === nominationId);
  if (!n || !isMember(db, n.groupId, userId)) throw new AppError("You can only rate titles in your own groups.");
  if (n.status !== "active") throw new AppError("This title has been watched; add a review instead.");
  const others = db.ratings.filter((r) => !(r.nominationId === nominationId && r.userId === userId));
  return { ...db, ratings: [...others, { nominationId, userId, score, updatedAt: Date.now() }] };
}

export function clearRating(db: DemoDb, nominationId: string): DemoDb {
  const userId = me(db);
  return { ...db, ratings: db.ratings.filter((r) => !(r.nominationId === nominationId && r.userId === userId)) };
}

// ---------- Read models (never expose another member's individual rating) ----------

export interface GroupSummary {
  group: Group;
  memberCount: number;
  titleCount: number;
  top: { title: string; score: number } | null;
  isAdmin: boolean;
}

export interface ListEntry extends Ranked {
  nomination: Nomination;
  title: Title;
  ratingCount: number;
  nominatorName: string;
  myScore: number | null;
}

function nominatorName(db: DemoDb, id: string | null): string {
  if (id === null) return "former member";
  if (id === db.currentUserId) return "you";
  return db.profiles.find((p) => p.id === id)?.name ?? "former member";
}

export function rankedList(db: DemoDb, groupId: string): ListEntry[] {
  if (!isMember(db, groupId)) return [];
  const memberCount = db.memberships.filter((m) => m.groupId === groupId).length;
  const active = db.nominations.filter((n) => n.groupId === groupId && n.status === "active");
  const inputs = active.map((n) => {
    const rs = db.ratings.filter((r) => r.nominationId === n.id);
    return {
      id: n.id,
      createdAt: n.createdAt,
      ratingCount: rs.length,
      ratingSum: rs.reduce((s, r) => s + r.score, 0),
      nomination: n,
      title: db.titles.find((t) => t.id === n.titleId) ?? findTitle(n.titleId)!,
      nominatorName: nominatorName(db, n.nominatedBy),
      myScore: rs.find((r) => r.userId === db.currentUserId)?.score ?? null,
    };
  });
  return rankNominations(inputs, memberCount);
}

export function myGroups(db: DemoDb): GroupSummary[] {
  if (!db.currentUserId) return [];
  return db.memberships
    .filter((m) => m.userId === db.currentUserId)
    .sort((a, b) => b.joinedAt - a.joinedAt)
    .map((m) => {
      const group = db.groups.find((g) => g.id === m.groupId)!;
      const list = rankedList(db, group.id);
      const first = list[0];
      return {
        group,
        memberCount: db.memberships.filter((x) => x.groupId === group.id).length,
        titleCount: list.length,
        top: first && first.groupScore !== null ? { title: first.title.title, score: first.groupScore } : null,
        isAdmin: m.role === "admin",
      };
    });
}

export function members(db: DemoDb, groupId: string) {
  if (!isMember(db, groupId)) return [];
  return db.memberships
    .filter((m) => m.groupId === groupId)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((m) => ({ ...m, name: db.profiles.find((p) => p.id === m.userId)?.name ?? "Member", isMe: m.userId === db.currentUserId }));
}
