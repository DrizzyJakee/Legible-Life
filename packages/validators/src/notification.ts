import {
  NOTIFICATION_CATEGORY_VALUES,
  NOTIFICATION_TAB_VALUES,
  PUSH_ELIGIBLE_NOTIFICATION_TYPES,
} from '@legible/types';
import type { ExpoPushMessage, PushableNotification } from '@legible/types';
import { z } from 'zod';

/** Inbox tab query param (project L2). */
export const NotificationTabSchema = z.enum(NOTIFICATION_TAB_VALUES);

/** The tab a row maps to — every tab except `all` (project L2). */
export const NotificationCategorySchema = z.enum(NOTIFICATION_CATEGORY_VALUES);

/** Minimal actor header on a notification row. */
export const NotificationActorSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().optional(),
});

/** One inbox row (project L1/L2). */
export const NotificationItemSchema = z.object({
  id: z.string().uuid(),
  category: NotificationCategorySchema,
  type: z.string(),
  actor: NotificationActorSchema.nullable(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  metadata: z.record(z.unknown()),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});

/** A page of the inbox (project L1/L2). */
export const NotificationPageSchema = z.object({
  items: z.array(NotificationItemSchema),
  nextCursor: z.string().nullable(),
  unreadCount: z.number().int().nonnegative(),
});

/** Per-category push preferences (project L4). */
export const NotificationPreferencesSchema = z.object({
  pushComments: z.boolean(),
  pushFriendRequests: z.boolean(),
  pushAccolades: z.boolean(),
});

/** `PATCH /notifications/preferences` body — any subset of the toggles. */
export const UpdateNotificationPreferencesRequestSchema = z.object({
  pushComments: z.boolean().optional(),
  pushFriendRequests: z.boolean().optional(),
  pushAccolades: z.boolean().optional(),
});

/** `PUT /notifications/push-token` body. */
export const RegisterPushTokenRequestSchema = z.object({
  token: z.string().min(1),
  platform: z.enum(['ios', 'android']),
});

/**
 * Build Expo push messages for the claimed push-eligible notifications × the
 * recipient's device tokens (project L3). Pure: no globals, identical in Vitest
 * (Node) and the Deno edge runtime. The push-eligibility gate lives in SQL
 * (`claim_notification_pushes`); this only shapes the copy. Returns `[]` when
 * either list is empty.
 */
export function buildExpoPushMessages(
  notifications: PushableNotification[],
  tokens: string[],
): ExpoPushMessage[] {
  const messages: ExpoPushMessage[] = [];
  for (const n of notifications) {
    const { title, body } = pushCopy(n);
    for (const to of tokens) {
      messages.push({
        to,
        title,
        body,
        data: { type: n.type, targetType: n.targetType, targetId: n.targetId },
      });
    }
  }
  return messages;
}

function pushCopy(n: PushableNotification): { title: string; body: string } {
  const actor = n.actorName && n.actorName.length > 0 ? n.actorName : 'Someone';
  switch (n.type) {
    case 'comment':
      return {
        title: actor,
        body: n.targetType === 'ranking' ? 'commented on your list' : 'commented on your post',
      };
    case 'friend_request':
      return { title: actor, body: 'sent you a friend request' };
    case 'accolade_earned': {
      const name = typeof n.metadata.name === 'string' ? n.metadata.name : 'a new accolade';
      const level = typeof n.metadata.level === 'number' ? ` (Level ${n.metadata.level})` : '';
      return { title: 'Accolade earned!', body: `You reached ${name}${level}` };
    }
    default:
      return { title: 'Legible', body: 'You have a new notification' };
  }
}

/** Re-export the push-eligible set for callers that branch on it. */
export { PUSH_ELIGIBLE_NOTIFICATION_TYPES };
