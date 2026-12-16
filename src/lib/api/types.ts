import type { GroupSummary, ListEntry } from "../demo-db";
import type { Group, Role, Title } from "../types";

export type { GroupSummary, ListEntry };

export interface SessionUser {
  id: string;
  name: string;
}

export type SessionState = { status: "loading" } | { status: "out" } | { status: "in"; user: SessionUser };

export interface GroupInfo {
  group: Group;
  isAdmin: boolean;
  memberCount: number;
}

export interface MemberView {
  userId: string;
  name: string;
  role: Role;
  joinedAt: number;
  isMe: boolean;
}

/**
 * Everything the screens need. Two versions implement it: demo (sample data in
 * this browser) and live (the Supabase project). Every method may throw an
 * AppError whose message can be shown to the person as-is.
 */
export interface Api {
  mode: "demo" | "live";

  // Accounts
  signUp(username: string, password: string, name: string): Promise<void>;
  signIn(username: string, password: string): Promise<void>;
  signOut(): Promise<void>;

  // Groups
  myGroups(): Promise<GroupSummary[]>;
  groupInfo(groupId: string): Promise<GroupInfo | null>;
  createGroup(name: string): Promise<string>;
  joinByCode(code: string): Promise<string>;
  joinByToken(token: string): Promise<string>;
  invitePreview(token: string): Promise<{ name: string; memberCount: number } | null>;
  resetInvite(groupId: string): Promise<void>;
  members(groupId: string): Promise<MemberView[]>;
  removeMember(groupId: string, userId: string): Promise<void>;
  setRole(groupId: string, userId: string, role: Role): Promise<void>;
  deleteGroup(groupId: string): Promise<void>;

  // Titles and nominations
  rankedList(groupId: string): Promise<ListEntry[]>;
  searchTitles(query: string): Promise<Title[]>;
  nominatedTitles(groupId: string): Promise<Map<string, string>>;
  nominate(groupId: string, titleId: string, reason: string): Promise<{ nominationId: string; existing: boolean }>;
  withdrawNomination(nominationId: string): Promise<void>;

  // Ratings
  rate(nominationId: string, score: number): Promise<void>;
  clearRating(nominationId: string): Promise<void>;

  /** Calls back when data that a screen shows may have changed. Returns an unsubscribe function. */
  subscribe(groupId: string | null, onChange: () => void): () => void;
}
