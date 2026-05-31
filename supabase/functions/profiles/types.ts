// Runtime ports for the `profiles` edge function. Pure types so the handler
// logic (handlers.ts) typechecks under `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P4u). The Supabase-backed implementations live in runtime.ts
// (tsc-excluded). Profile rows are created server-side here (NOT via an
// auth.users trigger — that would collide with seed.sql + the Phase-2/3 RLS
// scripts that insert profiles directly).

import type { Captor } from '@legible/analytics';
import type {
  FeedItem,
  Profile,
  ProfileView,
  PublicProfile,
  Top5Surface,
  Visibility,
} from '@legible/types';

export interface AuthedUser {
  id: string;
}

/** Editable profile columns (`PATCH /me/profile`). */
export interface ProfileUpsertFields {
  displayName?: string;
  bio?: string | null;
  defaultVisibility?: Visibility;
  username?: string;
}

export interface ProfilesDbGateway {
  getProfile(id: string): Promise<Profile | null>;
  /** Whether a profile row already exists for this auth user. */
  profileExists(id: string): Promise<boolean>;
  /** Whether `username` is taken by anyone other than `excludeId`. */
  usernameTaken(username: string, excludeId: string): Promise<boolean>;
  /** Create (first completion) or update the caller's profile row. */
  upsertProfile(id: string, fields: ProfileUpsertFields): Promise<Profile>;
  /** Owner of a media asset (or null if missing/deleted). */
  assetOwner(assetId: string): Promise<string | null>;
  /** Attach `assetId` as the profile's avatar and set avatar_url. */
  attachAvatar(ownerId: string, assetId: string): Promise<void>;
  /** Remove the avatar attachment and clear avatar_url. */
  clearAvatar(ownerId: string): Promise<void>;
  /** Minimal public profile (header + counts) by username. */
  getPublicProfile(username: string): Promise<PublicProfile | null>;
  /**
   * The full profile-identity read (Phase 8). Visibility-scoped to `viewer` via
   * the migration-0030 `can_view`-scoped read functions. Null when the username
   * does not exist.
   */
  getProfileView(viewer: string, username: string): Promise<ProfileView | null>;
  /**
   * One keyset page of the target's post-verb activity, viewer-scoped (reuses
   * the feed FeedItem shape). Null when the username does not exist; `[]` when
   * the target has no viewable activity.
   */
  getProfileActivity(
    viewer: string,
    username: string,
    limit: number,
    beforeCreatedAt: string | null,
    beforeId: string | null,
  ): Promise<FeedItem[] | null>;
  /** Owner sets/replaces the curated Top 5 for a surface (Phase 8 J2). */
  setTop5(ownerId: string, surface: Top5Surface, itemIds: string[]): Promise<void>;
  /** Owner sets/replaces their taste tags (Phase 8 J3). */
  setTasteTags(ownerId: string, tags: string[]): Promise<void>;
}

export interface ProfilesContext {
  user: AuthedUser | null;
  db: ProfilesDbGateway;
  analytics: Captor;
}
