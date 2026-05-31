/**
 * Social-graph DTOs. Field shapes mirror `legible_life_agentic_context_v1_1.md`
 * §10 (`friendships` / `follows`) and §18 (Social Graph contracts). Phase 4.
 */

/** `friendships.status` values (the §10 check constraint). */
export const FRIENDSHIP_STATUS_VALUES = ['pending', 'accepted', 'rejected', 'blocked'] as const;

export type FriendshipStatus = (typeof FRIENDSHIP_STATUS_VALUES)[number];

/**
 * Why a profile surfaced in `GET /social/suggestions` (project C3). The first
 * two are 2nd-degree-graph reasons; the last two are the cold-start fallback.
 */
export const SUGGESTION_REASON_VALUES = [
  'friends_of_friends',
  'followed_by_friends',
  'popular',
  'recently_active',
] as const;

export type SuggestionReason = (typeof SUGGESTION_REASON_VALUES)[number];

/** `POST /friends/request` body — target the addressee by id. */
export interface FriendRequestInput {
  addresseeId: string;
}

/** `POST /friends/accept` body — the pending friendship row the addressee accepts. */
export interface AcceptFriendInput {
  friendshipId: string;
}

/** `POST /follows/:userId` / `DELETE /follows/:userId` — the other user. */
export interface FollowInput {
  userId: string;
}

/** `POST/DELETE /blocks/:userId` — the user to block/unblock. */
export interface BlockInput {
  userId: string;
}

/** `POST/DELETE /mutes/:userId` — the user to mute/unmute. */
export interface MuteInput {
  userId: string;
}

/**
 * One `GET /social/suggestions` candidate (project C3; the endpoint returns at
 * most 25, excluding self / already-connected / blocked).
 */
export interface SuggestionResult {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  mutualCount: number;
  reason: SuggestionReason;
}
