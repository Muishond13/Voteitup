"use client";

import { SAMPLE_TITLES, searchTitles } from "../catalogue";
import * as dbx from "../demo-db";
import { AppError } from "../demo-db";
import { read, subscribeStore, update } from "../store";
import type { DemoDb } from "../types";
import type { Api } from "./types";

/** Runs a change against the demo data and returns a value from it. */
function change<T>(fn: (db: DemoDb) => { db: DemoDb; value: T }): T {
  let value!: T;
  update((db) => {
    const r = fn(db);
    value = r.value;
    return r.db;
  });
  return value;
}

export const demoApi: Api = {
  mode: "demo",

  async signUp(_username, _password, name) {
    update((db) => dbx.signIn(db, name));
  },
  async signIn() {
    throw new AppError("Demo mode only asks for a name.");
  },
  async signOut() {
    update(dbx.signOut);
  },

  async myGroups() {
    return dbx.myGroups(read());
  },
  async groupInfo(groupId) {
    const db = read();
    if (!dbx.isMember(db, groupId)) return null;
    return {
      group: db.groups.find((g) => g.id === groupId)!,
      isAdmin: dbx.isAdmin(db, groupId),
      memberCount: db.memberships.filter((m) => m.groupId === groupId).length,
    };
  },
  async createGroup(name) {
    return change((db) => {
      const r = dbx.createGroup(db, name);
      return { db: r.db, value: r.groupId };
    });
  },
  async joinByCode(code) {
    return change((db) => {
      const r = dbx.joinGroup(db, code);
      return { db: r.db, value: r.groupId };
    });
  },
  async joinByToken(token) {
    return this.joinByCode(token);
  },
  async invitePreview(token) {
    const db = read();
    const g = db.groups.find((x) => x.inviteToken === token);
    return g ? { name: g.name, memberCount: db.memberships.filter((m) => m.groupId === g.id).length } : null;
  },
  async resetInvite(groupId) {
    update((db) => dbx.resetInvite(db, groupId));
  },
  async members(groupId) {
    return dbx.members(read(), groupId).map((m) => ({
      userId: m.userId,
      name: m.name,
      role: m.role,
      joinedAt: m.joinedAt,
      isMe: m.isMe,
    }));
  },
  async removeMember(groupId, userId) {
    update((db) => dbx.removeMember(db, groupId, userId));
  },
  async setRole(groupId, userId, role) {
    update((db) => dbx.setRole(db, groupId, userId, role));
  },
  async deleteGroup(groupId) {
    update((db) => dbx.deleteGroup(db, groupId));
  },

  async rankedList(groupId) {
    return dbx.rankedList(read(), groupId);
  },
  async searchTitles(query) {
    return query.trim() ? searchTitles(query) : SAMPLE_TITLES.slice(0, 10);
  },
  async nominatedTitles(groupId) {
    return new Map(read().nominations.filter((n) => n.groupId === groupId).map((n) => [n.titleId, n.id]));
  },
  async nominate(groupId, titleId, reason) {
    return change((db) => {
      const r = dbx.nominate(db, groupId, titleId, reason);
      return { db: r.db, value: { nominationId: r.nominationId, existing: r.existing } };
    });
  },
  async withdrawNomination(nominationId) {
    update((db) => dbx.withdrawNomination(db, nominationId));
  },

  async rate(nominationId, score) {
    update((db) => dbx.rate(db, nominationId, score));
  },
  async clearRating(nominationId) {
    update((db) => dbx.clearRating(db, nominationId));
  },

  subscribe(_groupId, onChange) {
    return subscribeStore(onChange);
  },
};
