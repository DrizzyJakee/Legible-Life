// Runtime ports for the `social` edge function (friends / follows / suggestions
// / blocks / mutes). Pure types so handlers.ts typechecks under
// `tsc -p functions/tsconfig.json` (ACCEPTANCE P4u). The block edge-cleanup,
// race-collapse guard, and suggestion ranking are DB-side (migrations 0021/0022);
// these ports just call into them. Supabase-backed impls live in runtime.ts.

import type { Captor } from '@legible/analytics';
import type { SuggestionResult } from '@legible/types';

export interface AuthedUser {
  id: string;
}

export interface FriendshipRow {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: string;
}

/** Minimal profile shape for friends/following lists. */
export interface ProfileSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio?: string | null;
  isCreator?: boolean;
  counts?: {
    ratings: number;
    lists: number;
  };
  viewerIsFollowing?: boolean;
  followsViewer?: boolean;
}

/** An incoming pending friend request (for the addressee to accept/reject). */
export interface FriendRequestSummary {
  friendshipId: string;
  requester: ProfileSummary;
}

export interface SocialDbGateway {
  // friends
  upsertFriendRequest(requesterId: string, addresseeId: string): Promise<{ created: boolean }>;
  getFriendship(id: string): Promise<FriendshipRow | null>;
  acceptFriendship(id: string): Promise<FriendshipRow | null>;
  /** Delete a friendship if `userId` is a participant; returns whether a row went. */
  deleteFriendship(id: string, userId: string): Promise<boolean>;
  /** True when `userId` has no accepted friendship yet (next accept is their first). */
  isFirstAcceptedFriendship(userId: string): Promise<boolean>;
  listFriends(userId: string): Promise<ProfileSummary[]>;
  /** Pending requests where `userId` is the addressee. */
  listIncomingRequests(userId: string): Promise<FriendRequestSummary[]>;
  // follows
  getProfileByUsername(username: string): Promise<ProfileSummary | null>;
  follow(followerId: string, followingId: string): Promise<void>;
  unfollow(followerId: string, followingId: string): Promise<void>;
  removeFollower(ownerId: string, followerId: string): Promise<void>;
  listFollowers(userId: string, viewerId: string): Promise<ProfileSummary[]>;
  listFollowing(userId: string, viewerId: string): Promise<ProfileSummary[]>;
  // suggestions
  suggestions(viewerId: string, max: number): Promise<SuggestionResult[]>;
  // block / mute
  block(blockerId: string, blockedId: string): Promise<void>;
  unblock(blockerId: string, blockedId: string): Promise<void>;
  mute(muterId: string, mutedId: string): Promise<void>;
  unmute(muterId: string, mutedId: string): Promise<void>;
  listBlocked(blockerId: string): Promise<ProfileSummary[]>;
  listMuted(muterId: string): Promise<ProfileSummary[]>;
}

export interface SocialContext {
  user: AuthedUser | null;
  db: SocialDbGateway;
  analytics: Captor;
}
