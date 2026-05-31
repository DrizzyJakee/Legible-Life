import type { Category, FeedTab, SaveTargetType, SearchTab, Visibility } from '@legible/types';

/**
 * Structured properties carried by the `rating_created` engagement event
 * (project ACCEPTANCE O3). Phase 3 owns this event; the real PostHog client is
 * wired in Phase 12, so until then events are forwarded to a no-op captor.
 */
export interface RatingCreatedProperties {
  itemId: string;
  category: Category;
  ratingValue: number;
  hasReview: boolean;
  photoCount: number;
  visibility: Visibility;
}

/**
 * Properties for the `account_created` activation event (project O2). Phase 4.
 * `method` distinguishes the email/password path from Sign in with Apple.
 */
export interface AccountCreatedProperties {
  method: 'email' | 'apple';
}

/**
 * Properties for the `profile_completed` activation event (project O2). Fires
 * once, when a user first sets a valid username + profile.
 */
export interface ProfileCompletedProperties {
  hasAvatar: boolean;
}

/**
 * Properties for the `first_friend_added` activation event (project O2). Fires
 * once, on the actor's first accepted friendship.
 */
export interface FirstFriendAddedProperties {
  friendId: string;
}

/**
 * Properties for the `feed_session_started` engagement event (project O3).
 * Phase 5. Fires when a feed tab mounts; `tab` is which of the three tabs.
 */
export interface FeedSessionStartedProperties {
  tab: FeedTab;
}

/**
 * Properties for the `like_created` engagement event (project O3). Phase 5.
 * Fires when the viewer likes a post (the `activity_event`).
 */
export interface LikeCreatedProperties {
  activityEventId: string;
  authorId: string;
}

/**
 * Properties for the `comment_created` engagement event (project O3). Phase 5.
 * `isReply` distinguishes a top-level comment from a one-level reply.
 */
export interface CommentCreatedProperties {
  activityEventId: string;
  isReply: boolean;
}

/**
 * Properties for the `save_created` engagement event (project O3). Phase 5.
 * `targetType` is the saved object kind (`item` for rating posts, `ranking` for lists).
 */
export interface SaveCreatedProperties {
  targetType: SaveTargetType;
  targetId: string;
}

/**
 * Properties for the `save_from_friend_activity` discovery-loop event (project
 * O4). Phase 5. Fires when a save originates from a friend's post; carries the
 * attribution recorded on the `saves` row (project G5).
 */
export interface SaveFromFriendActivityProperties {
  targetId: string;
  sourceUserId: string;
  sourceActivityId: string;
}

/**
 * Properties for the `search_executed` engagement event (project O3). Phase 6.
 * Carries the tab + query length + result count — **never the raw query text**
 * (PII minimization, project I5/RISKS).
 */
export interface SearchExecutedProperties {
  tab: SearchTab;
  queryLength: number;
  resultCount: number;
}

/**
 * Properties for the `first_list_created` activation event (project O2). Phase 7.
 * Fires once, when a user creates their first ranking.
 */
export interface FirstListCreatedProperties {
  rankingId: string;
}

/**
 * Properties for the `list_created` engagement event (project O3). Phase 7.
 * Fires on every ranking create; `category` is null for a mixed-category list.
 */
export interface ListCreatedProperties {
  category: Category | null;
  itemCount: number;
  visibility: Visibility;
}

/**
 * Properties for the `save_from_list` discovery-loop event (project O4). Phase 7.
 * Fires when an item is saved from a list; carries the source ranking +
 * saved item (raw titles/notes are never sent — PII posture).
 */
export interface SaveFromListProperties {
  sourceRankingId: string;
  itemId: string;
}

/**
 * Properties for the `list_view_to_make_my_version` discovery-loop event (project
 * O4). Phase 7. Fires when a viewer clones a list via "Make My Version".
 */
export interface ListViewToMakeMyVersionProperties {
  sourceRankingId: string;
}

/**
 * Properties for the `profile_viewed` engagement event (project O3). Phase 8.
 * Emitted server-side on a profile read; carries only whether the caller viewed
 * their own profile — never a username, viewed-user id, or profile content (PII).
 */
export interface ProfileViewedProperties {
  isOwnProfile: boolean;
}

/**
 * Discriminated union of analytics events Legible Life emits. Phase 3 owns
 * `rating_created`; Phase 4 adds the three activation events (project O2);
 * Phase 5 adds the five feed/post engagement events (project O3 + O4); Phase 6
 * adds `search_executed` (project O3); later phases extend this union further.
 */
export type AnalyticsEvent =
  | { name: 'rating_created'; properties: RatingCreatedProperties }
  | { name: 'account_created'; properties: AccountCreatedProperties }
  | { name: 'profile_completed'; properties: ProfileCompletedProperties }
  | { name: 'first_friend_added'; properties: FirstFriendAddedProperties }
  | { name: 'feed_session_started'; properties: FeedSessionStartedProperties }
  | { name: 'like_created'; properties: LikeCreatedProperties }
  | { name: 'comment_created'; properties: CommentCreatedProperties }
  | { name: 'save_created'; properties: SaveCreatedProperties }
  | { name: 'save_from_friend_activity'; properties: SaveFromFriendActivityProperties }
  | { name: 'search_executed'; properties: SearchExecutedProperties }
  | { name: 'first_list_created'; properties: FirstListCreatedProperties }
  | { name: 'list_created'; properties: ListCreatedProperties }
  | { name: 'save_from_list'; properties: SaveFromListProperties }
  | { name: 'list_view_to_make_my_version'; properties: ListViewToMakeMyVersionProperties }
  | { name: 'profile_viewed'; properties: ProfileViewedProperties };

/** The `name` discriminant of {@link AnalyticsEvent}. */
export type AnalyticsEventName = AnalyticsEvent['name'];

/**
 * Sink for analytics events. Handlers depend on this interface so a test can
 * inject a spy and Phase 12 can swap the no-op for the real PostHog client
 * without touching call sites.
 */
export interface Captor {
  capture(event: AnalyticsEvent): void;
}

/** Forward an event to a captor. Pure indirection so call sites stay uniform. */
export function captureEvent(captor: Captor, event: AnalyticsEvent): void {
  captor.capture(event);
}

/**
 * Build the `rating_created` event from a rating's properties and forward it
 * via the captor. This is the single emit path the ratings create handler
 * calls.
 */
export function emitRatingCreated(captor: Captor, properties: RatingCreatedProperties): void {
  captureEvent(captor, { name: 'rating_created', properties });
}

/** Emit the `account_created` activation event (project O2). Phase 4. */
export function emitAccountCreated(captor: Captor, properties: AccountCreatedProperties): void {
  captureEvent(captor, { name: 'account_created', properties });
}

/** Emit the `profile_completed` activation event (project O2). Phase 4. */
export function emitProfileCompleted(captor: Captor, properties: ProfileCompletedProperties): void {
  captureEvent(captor, { name: 'profile_completed', properties });
}

/** Emit the `first_friend_added` activation event (project O2). Phase 4. */
export function emitFirstFriendAdded(captor: Captor, properties: FirstFriendAddedProperties): void {
  captureEvent(captor, { name: 'first_friend_added', properties });
}

/** Emit the `feed_session_started` engagement event (project O3). Phase 5. */
export function emitFeedSessionStarted(
  captor: Captor,
  properties: FeedSessionStartedProperties,
): void {
  captureEvent(captor, { name: 'feed_session_started', properties });
}

/** Emit the `like_created` engagement event (project O3). Phase 5. */
export function emitLikeCreated(captor: Captor, properties: LikeCreatedProperties): void {
  captureEvent(captor, { name: 'like_created', properties });
}

/** Emit the `comment_created` engagement event (project O3). Phase 5. */
export function emitCommentCreated(captor: Captor, properties: CommentCreatedProperties): void {
  captureEvent(captor, { name: 'comment_created', properties });
}

/** Emit the `save_created` engagement event (project O3). Phase 5. */
export function emitSaveCreated(captor: Captor, properties: SaveCreatedProperties): void {
  captureEvent(captor, { name: 'save_created', properties });
}

/** Emit the `save_from_friend_activity` discovery-loop event (project O4). Phase 5. */
export function emitSaveFromFriendActivity(
  captor: Captor,
  properties: SaveFromFriendActivityProperties,
): void {
  captureEvent(captor, { name: 'save_from_friend_activity', properties });
}

/** Emit the `search_executed` engagement event (project O3). Phase 6. */
export function emitSearchExecuted(captor: Captor, properties: SearchExecutedProperties): void {
  captureEvent(captor, { name: 'search_executed', properties });
}

/** Emit the `first_list_created` activation event (project O2). Phase 7. */
export function emitFirstListCreated(captor: Captor, properties: FirstListCreatedProperties): void {
  captureEvent(captor, { name: 'first_list_created', properties });
}

/** Emit the `list_created` engagement event (project O3). Phase 7. */
export function emitListCreated(captor: Captor, properties: ListCreatedProperties): void {
  captureEvent(captor, { name: 'list_created', properties });
}

/** Emit the `save_from_list` discovery-loop event (project O4). Phase 7. */
export function emitSaveFromList(captor: Captor, properties: SaveFromListProperties): void {
  captureEvent(captor, { name: 'save_from_list', properties });
}

/** Emit the `list_view_to_make_my_version` discovery-loop event (project O4). Phase 7. */
export function emitListViewToMakeMyVersion(
  captor: Captor,
  properties: ListViewToMakeMyVersionProperties,
): void {
  captureEvent(captor, { name: 'list_view_to_make_my_version', properties });
}

/** Emit the `profile_viewed` engagement event (project O3). Phase 8. Server-side. */
export function emitProfileViewed(captor: Captor, properties: ProfileViewedProperties): void {
  captureEvent(captor, { name: 'profile_viewed', properties });
}

/**
 * A captor that discards events. This is the default sink for every surface
 * until Phase 12 installs and wires the real PostHog client behind the same
 * {@link Captor} interface.
 */
export const noopCaptor: Captor = {
  capture(): void {
    // Intentionally empty — there is no analytics backend until Phase 12.
  },
};
