"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppError, MAX_REASON, type ListEntry } from "../demo-db";
import { rankNominations } from "../ranking";
import type { MediaType, Role, Title } from "../types";
import type { Api, SessionState } from "./types";

/**
 * Live data in the Supabase project. Row-level security in the database is
 * what keeps data private; the checks here only give friendlier messages.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const liveConfigured = !!(URL && KEY);

/** Usernames become a placeholder address that can never receive mail (.invalid is reserved). */
const EMAIL_DOMAIN = "users.voteitup.invalid";
export const USERNAME_RULE = /^[a-z0-9_]{3,20}$/;

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
  if (!client) {
    if (!liveConfigured) throw new AppError("The app is not connected to its database yet.");
    client = createClient(URL!, KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "viu-auth" },
    });
  }
  return client;
}

// ---------- Session ----------

let session: SessionState = { status: "loading" };
const sessionListeners = new Set<() => void>();
let sessionStarted = false;

async function loadSession(userId: string | null) {
  if (!userId) {
    session = { status: "out" };
  } else {
    const { data } = await sb().from("profiles").select("display_name").eq("id", userId).maybeSingle();
    session = { status: "in", user: { id: userId, name: data?.display_name ?? "Member" } };
  }
  sessionListeners.forEach((l) => l());
}

function startSession() {
  if (sessionStarted) return;
  sessionStarted = true;
  sb()
    .auth.getSession()
    .then(({ data }) => loadSession(data.session?.user.id ?? null));
  sb().auth.onAuthStateChange((event, s) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
      // Defer: Supabase advises against awaiting other calls inside this callback.
      setTimeout(() => loadSession(s?.user.id ?? null), 0);
    }
  });
}

export function subscribeSession(listener: () => void) {
  startSession();
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}
export function getSession(): SessionState {
  return session;
}

function me(): string {
  if (session.status !== "in") throw new AppError("Please sign in first.");
  return session.user.id;
}

// ---------- Helpers ----------

const changeListeners = new Set<() => void>();
function changed() {
  changeListeners.forEach((l) => l());
}

type PgError = { code?: string; message: string } | null;

/** Turns a database error into a message for the screen. */
function fail(error: PgError, fallback = "Something went wrong. Please try again."): never {
  const msg = error?.message ?? "";
  if (error?.code === "P0001" && msg) throw new AppError(msg); // our own "raise exception" messages
  if (error?.code === "42501" || /row-level security/i.test(msg)) throw new AppError("You don't have permission to do that.");
  if (/fetch|network/i.test(msg)) throw new AppError("Can't reach the server. Check your connection and try again.");
  throw new AppError(fallback);
}

const TINTS = ["#F4D9B5", "#E9E2C9", "#E6D3D3", "#D6E4F0", "#D7F0E4", "#E4E1EC", "#DCE6FB", "#FDE7C8", "#F4D9E8"];

interface TitleRow {
  id: number;
  media_type: MediaType;
  title: string;
  year: number | null;
  synopsis: string | null;
  genres: string[];
  runtime_min: number | null;
  seasons: number | null;
}

function toTitle(r: TitleRow): Title {
  return {
    id: String(r.id),
    mediaType: r.media_type,
    title: r.title,
    year: r.year ?? 0,
    synopsis: r.synopsis ?? "",
    genres: r.genres ?? [],
    runtimeMin: r.runtime_min ?? undefined,
    seasons: r.seasons ?? undefined,
    tint: TINTS[r.id % TINTS.length],
  };
}

interface GroupRow {
  id: string;
  name: string;
  invite_code: string;
  invite_token: string;
  created_by: string | null;
  created_at: string;
}

const toGroup = (g: GroupRow) => ({
  id: g.id,
  name: g.name,
  inviteCode: g.invite_code,
  inviteToken: g.invite_token,
  createdBy: g.created_by,
  createdAt: Date.parse(g.created_at),
});

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

// ---------- The API ----------

export const liveApi: Api = {
  mode: "live",

  async signUp(username, password, name) {
    const u = username.trim().toLowerCase();
    if (!USERNAME_RULE.test(u)) throw new AppError("Usernames are 3 to 20 characters: letters, numbers or _.");
    const display = name.trim().slice(0, 40) || u;
    const { data, error } = await sb().auth.signUp({
      email: `${u}@${EMAIL_DOMAIN}`,
      password,
      options: { data: { name: display, username: u } },
    });
    if (error) {
      if (/already registered|already exists/i.test(error.message)) throw new AppError("That username is taken. Try another.");
      if (error.code === "weak_password" || /password/i.test(error.message))
        throw new AppError("Use at least 8 characters, with at least one letter and one number.");
      fail(error);
    }
    await loadSession(data.user?.id ?? null);
  },

  async signIn(username, password) {
    const u = username.trim().toLowerCase();
    const { data, error } = await sb().auth.signInWithPassword({ email: `${u}@${EMAIL_DOMAIN}`, password });
    if (error) {
      if (/invalid/i.test(error.message)) throw new AppError("Wrong username or password.");
      fail(error);
    }
    await loadSession(data.user?.id ?? null);
  },

  async signOut() {
    await sb().auth.signOut();
    await loadSession(null);
  },

  async myGroups() {
    const uid = me();
    const { data: mine, error } = await sb()
      .from("memberships")
      .select("role, joined_at, group:groups(*)")
      .eq("user_id", uid)
      .order("joined_at", { ascending: false });
    if (error) fail(error);
    const rows = (mine ?? []) as unknown as { role: Role; group: GroupRow }[];
    const ids = rows.map((r) => r.group.id);
    if (ids.length === 0) return [];

    const [{ data: allMembers }, { data: noms }] = await Promise.all([
      sb().from("memberships").select("group_id").in("group_id", ids),
      sb()
        .from("nominations")
        .select("id, group_id, created_at, rating_count, rating_sum, titles(title)")
        .in("group_id", ids)
        .eq("status", "active"),
    ]);

    return rows.map((r) => {
      const memberCount = (allMembers ?? []).filter((m) => m.group_id === r.group.id).length;
      const groupNoms = ((noms ?? []) as unknown as {
        id: number; group_id: string; created_at: string; rating_count: number; rating_sum: number; titles: { title: string };
      }[])
        .filter((n) => n.group_id === r.group.id)
        .map((n) => ({
          id: String(n.id),
          createdAt: Date.parse(n.created_at),
          ratingCount: n.rating_count,
          ratingSum: n.rating_sum,
          title: n.titles.title,
        }));
      const first = rankNominations(groupNoms, memberCount)[0];
      return {
        group: toGroup(r.group),
        memberCount,
        titleCount: groupNoms.length,
        top: first && first.groupScore !== null ? { title: first.title, score: first.groupScore } : null,
        isAdmin: r.role === "admin",
      };
    });
  },

  async groupInfo(groupId) {
    if (!isUuid(groupId)) return null;
    const uid = me();
    const { data: g } = await sb().from("groups").select("*").eq("id", groupId).maybeSingle();
    if (!g) return null;
    const { data: ms } = await sb().from("memberships").select("user_id, role").eq("group_id", groupId);
    const mine = (ms ?? []).find((m) => m.user_id === uid);
    if (!mine) return null;
    return { group: toGroup(g as GroupRow), isAdmin: mine.role === "admin", memberCount: ms!.length };
  },

  async createGroup(name) {
    const uid = me();
    const clean = name.trim().slice(0, 60);
    if (!clean) throw new AppError("Please give the group a name.");
    const { data, error } = await sb().from("groups").insert({ name: clean, created_by: uid }).select("id").single();
    if (error) fail(error);
    changed();
    return data.id as string;
  },

  async joinByCode(code) {
    me();
    const { data, error } = await sb().rpc("join_group", { code: code.trim().toUpperCase() });
    if (error) fail(error);
    changed();
    return data as string;
  },

  async joinByToken(token) {
    me();
    if (!isUuid(token)) throw new AppError("That invite link is not valid or has expired.");
    const { data, error } = await sb().rpc("join_group_by_link", { token });
    if (error) fail(error);
    changed();
    return data as string;
  },

  async invitePreview(token) {
    if (!isUuid(token)) return null;
    const { data, error } = await sb().rpc("invite_preview", { token });
    if (error) fail(error);
    const row = (data as { name: string; member_count: number }[])[0];
    return row ? { name: row.name, memberCount: row.member_count } : null;
  },

  async resetInvite(groupId) {
    const { error } = await sb().rpc("reset_invite", { gid: groupId });
    if (error) fail(error);
    changed();
  },

  async members(groupId) {
    const uid = me();
    const { data, error } = await sb()
      .from("memberships")
      .select("user_id, role, joined_at, profile:profiles(display_name)")
      .eq("group_id", groupId)
      .order("joined_at");
    if (error) fail(error);
    return ((data ?? []) as unknown as { user_id: string; role: Role; joined_at: string; profile: { display_name: string } | null }[]).map(
      (m) => ({
        userId: m.user_id,
        name: m.profile?.display_name ?? "Member",
        role: m.role,
        joinedAt: Date.parse(m.joined_at),
        isMe: m.user_id === uid,
      }),
    );
  },

  async removeMember(groupId, userId) {
    const { error } = await sb().from("memberships").delete().eq("group_id", groupId).eq("user_id", userId);
    if (error) fail(error);
    changed();
  },

  async setRole(groupId, userId, role) {
    if (role === "member") {
      const { data } = await sb().from("memberships").select("user_id").eq("group_id", groupId).eq("role", "admin");
      if ((data ?? []).filter((m) => m.user_id !== userId).length === 0) throw new AppError("A group needs at least one admin.");
    }
    const { error } = await sb().from("memberships").update({ role }).eq("group_id", groupId).eq("user_id", userId);
    if (error) fail(error);
    changed();
  },

  async deleteGroup(groupId) {
    const { error } = await sb().from("groups").delete().eq("id", groupId);
    if (error) fail(error);
    changed();
  },

  async rankedList(groupId) {
    const uid = me();
    const [{ data: noms, error }, { count }] = await Promise.all([
      sb()
        .from("nominations")
        .select("id, group_id, title_id, nominated_by, reason, status, created_at, rating_count, rating_sum, titles(*)")
        .eq("group_id", groupId)
        .eq("status", "active"),
      sb().from("memberships").select("user_id", { count: "exact", head: true }).eq("group_id", groupId),
    ]);
    if (error) fail(error);
    const rows = (noms ?? []) as unknown as {
      id: number; group_id: string; title_id: number; nominated_by: string | null; reason: string | null;
      status: "active" | "watched"; created_at: string; rating_count: number; rating_sum: number; titles: TitleRow;
    }[];
    const nomIds = rows.map((n) => n.id);
    const nominators = [...new Set(rows.map((n) => n.nominated_by).filter((x): x is string => !!x))];
    const [{ data: mine }, { data: people }] = await Promise.all([
      nomIds.length ? sb().from("ratings").select("nomination_id, score").in("nomination_id", nomIds) : Promise.resolve({ data: [] }),
      nominators.length ? sb().from("profiles").select("id, display_name").in("id", nominators) : Promise.resolve({ data: [] }),
    ]);
    const myScores = new Map((mine ?? []).map((r: { nomination_id: number; score: number }) => [r.nomination_id, r.score]));
    const names = new Map((people ?? []).map((p: { id: string; display_name: string }) => [p.id, p.display_name]));

    const items = rows.map((n) => ({
      id: String(n.id),
      createdAt: Date.parse(n.created_at),
      ratingCount: n.rating_count,
      ratingSum: n.rating_sum,
      nomination: {
        id: String(n.id),
        groupId: n.group_id,
        titleId: String(n.title_id),
        nominatedBy: n.nominated_by,
        reason: n.reason ?? "",
        status: n.status,
        createdAt: Date.parse(n.created_at),
      },
      title: toTitle(n.titles),
      nominatorName:
        n.nominated_by === null ? "former member" : n.nominated_by === uid ? "you" : (names.get(n.nominated_by) ?? "former member"),
      myScore: myScores.get(n.id) ?? null,
    }));
    return rankNominations(items, count ?? 1) as ListEntry[];
  },

  async searchTitles(query) {
    const q = query.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
    let req = sb().from("titles").select("*").limit(10);
    req = q ? req.ilike("title", `%${q}%`).order("title") : req.order("id");
    const { data, error } = await req;
    if (error) fail(error);
    return (data as TitleRow[]).map(toTitle);
  },

  async nominatedTitles(groupId) {
    const { data, error } = await sb().from("nominations").select("id, title_id").eq("group_id", groupId);
    if (error) fail(error);
    return new Map((data ?? []).map((n) => [String(n.title_id), String(n.id)]));
  },

  async nominate(groupId, titleId, reason) {
    const uid = me();
    if (reason.length > MAX_REASON) throw new AppError(`Keep the reason to ${MAX_REASON} characters.`);
    const { data, error } = await sb()
      .from("nominations")
      .insert({ group_id: groupId, title_id: Number(titleId), nominated_by: uid, reason: reason.trim() || null })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") {
        const { data: existing } = await sb()
          .from("nominations")
          .select("id")
          .eq("group_id", groupId)
          .eq("title_id", Number(titleId))
          .single();
        if (existing) return { nominationId: String(existing.id), existing: true };
      }
      fail(error);
    }
    changed();
    return { nominationId: String(data.id), existing: false };
  },

  async withdrawNomination(nominationId) {
    const { error } = await sb().from("nominations").delete().eq("id", Number(nominationId));
    if (error) fail(error);
    changed();
  },

  async rate(nominationId, score) {
    const uid = me();
    if (!Number.isInteger(score) || score < 1 || score > 10) throw new AppError("Ratings are whole numbers from 1 to 10.");
    const { error } = await sb()
      .from("ratings")
      .upsert(
        { nomination_id: Number(nominationId), user_id: uid, score, updated_at: new Date().toISOString() },
        { onConflict: "nomination_id,user_id" },
      );
    if (error) fail(error, "Couldn't save your rating. Please try again.");
    changed();
  },

  async clearRating(nominationId) {
    const uid = me();
    const { error } = await sb().from("ratings").delete().eq("nomination_id", Number(nominationId)).eq("user_id", uid);
    if (error) fail(error);
    changed();
  },

  subscribe(groupId, onChange) {
    changeListeners.add(onChange);
    const channel = groupId
      ? sb()
          .channel(`group-${groupId}-${Math.random().toString(36).slice(2)}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "nominations", filter: `group_id=eq.${groupId}` }, onChange)
          .subscribe()
      : null;
    return () => {
      changeListeners.delete(onChange);
      if (channel) sb().removeChannel(channel);
    };
  },
};
