export type MediaType = "movie" | "tv";
export type Role = "admin" | "member";

export interface Title {
  id: string;
  mediaType: MediaType;
  title: string;
  year: number;
  synopsis: string;
  genres: string[];
  runtimeMin?: number;
  seasons?: number;
  /** Placeholder poster colour until TMDB posters are connected. */
  tint: string;
}

export interface Profile {
  id: string;
  name: string;
}

export interface Group {
  id: string;
  name: string;
  inviteCode: string;
  inviteToken: string;
  createdBy: string | null;
  createdAt: number;
}

export interface Membership {
  groupId: string;
  userId: string;
  role: Role;
  joinedAt: number;
}

export interface Nomination {
  id: string;
  groupId: string;
  titleId: string;
  nominatedBy: string | null;
  reason: string;
  status: "active" | "watched";
  createdAt: number;
}

export interface Rating {
  nominationId: string;
  userId: string;
  score: number;
  updatedAt: number;
}

export interface DemoDb {
  version: 1;
  currentUserId: string | null;
  profiles: Profile[];
  groups: Group[];
  memberships: Membership[];
  titles: Title[];
  nominations: Nomination[];
  ratings: Rating[];
}
