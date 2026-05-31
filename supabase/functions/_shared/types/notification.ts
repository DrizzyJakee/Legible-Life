/**
 * Notifications inbox DTOs (Phase 10, project L1–L4). Mirrors §15 (Notification
 * Types + Center UX) and §18 (`GET /notifications?tab=…`). The inbox reads the
 * `notifications` table (§10); the six locked tabs are All / Likes / Comments /
 * Follows / Lists / Accolades.
 */

/** The six locked inbox tabs (project L2). `all` is the unfiltered view. */
export const NOTIFICATION_TAB_VALUES = [
  'all',
  'likes',
  'comments',
  'follows',
  'lists',
  'accolades',
] as const;
export type NotificationTab = (typeof NOTIFICATION_TAB_VALUES)[number];

/** The five concrete categories a row maps to (every tab except `all`). */
export const NOTIFICATION_CATEGORY_VALUES = [
  'likes',
  'comments',
  'follows',
  'lists',
  'accolades',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORY_VALUES)[number];

/**
 * The only notification types that produce a push in MVP (project L3): comments
 * on the user's content, friend requests, and accolades earned. Never likes or
 * saves. The server-side `claim_notification_pushes` enforces this same set.
 */
export const PUSH_ELIGIBLE_NOTIFICATION_TYPES = [
  'comment',
  'friend_request',
  'accolade_earned',
] as const;
export type PushEligibleNotificationType = (typeof PUSH_ELIGIBLE_NOTIFICATION_TYPES)[number];

/** Minimal actor header shown on a notification row (null for system rows). */
export interface NotificationActor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
}

/** One inbox row (project L1/L2). `category` is the tab it belongs to. */
export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  type: string;
  actor: NotificationActor | null;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

/**
 * A page of the inbox (`GET /notifications?tab=…`, project L1/L2). `nextCursor`
 * is the opaque keyset (reuses the feed cursor codec); `unreadCount` powers the
 * bell badge.
 */
export interface NotificationPage {
  items: NotificationItem[];
  nextCursor: string | null;
  unreadCount: number;
}

/**
 * Per-category push preferences (project L4). Exactly the three L3 push
 * categories; each defaults to `true` server-side. The inbox always shows every
 * category — these gate push delivery only.
 */
export interface NotificationPreferences {
  pushComments: boolean;
  pushFriendRequests: boolean;
  pushAccolades: boolean;
}

/** `PATCH /notifications/preferences` body — any subset of the three toggles. */
export interface UpdateNotificationPreferencesRequest {
  pushComments?: boolean;
  pushFriendRequests?: boolean;
  pushAccolades?: boolean;
}

/** `PUT /notifications/push-token` body — one Expo push token per device. */
export interface RegisterPushTokenRequest {
  token: string;
  platform: 'ios' | 'android';
}

/**
 * The minimal notification shape the pure {@link
 * import('@legible/validators').buildExpoPushMessages} builder consumes — what
 * the SQL claim returns plus the actor's display name.
 */
export interface PushableNotification {
  type: string;
  actorName: string | null;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
}

/** A single Expo push message (the subset of the Expo push API MVP uses). */
export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}
