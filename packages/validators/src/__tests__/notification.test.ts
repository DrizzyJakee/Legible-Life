import type {
  AssertTrue,
  Equals,
  ExpoPushMessage,
  NotificationActor,
  NotificationCategory,
  NotificationItem,
  NotificationPage,
  NotificationPreferences,
  NotificationTab,
  RegisterPushTokenRequest,
  UpdateNotificationPreferencesRequest,
} from '@legible/types';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  buildExpoPushMessages,
  NotificationActorSchema,
  NotificationCategorySchema,
  NotificationItemSchema,
  NotificationPageSchema,
  NotificationPreferencesSchema,
  NotificationTabSchema,
  RegisterPushTokenRequestSchema,
  UpdateNotificationPreferencesRequestSchema,
} from '../notification';

// ---------------------------------------------------------------------------
// Compile-time parity between the @legible/types DTOs and the Zod schemas.
// ---------------------------------------------------------------------------
type _Tab = AssertTrue<Equals<NotificationTab, z.infer<typeof NotificationTabSchema>>>;
type _Cat = AssertTrue<Equals<NotificationCategory, z.infer<typeof NotificationCategorySchema>>>;
type _Actor = AssertTrue<Equals<NotificationActor, z.infer<typeof NotificationActorSchema>>>;
type _Item = AssertTrue<Equals<NotificationItem, z.infer<typeof NotificationItemSchema>>>;
type _Page = AssertTrue<Equals<NotificationPage, z.infer<typeof NotificationPageSchema>>>;
type _Prefs = AssertTrue<
  Equals<NotificationPreferences, z.infer<typeof NotificationPreferencesSchema>>
>;
type _Update = AssertTrue<
  Equals<
    UpdateNotificationPreferencesRequest,
    z.infer<typeof UpdateNotificationPreferencesRequestSchema>
  >
>;
type _Token = AssertTrue<
  Equals<RegisterPushTokenRequest, z.infer<typeof RegisterPushTokenRequestSchema>>
>;

const _equivalenceMarkers: ReadonlyArray<unknown> = [
  null as unknown as _Tab,
  null as unknown as _Cat,
  null as unknown as _Actor,
  null as unknown as _Item,
  null as unknown as _Page,
  null as unknown as _Prefs,
  null as unknown as _Update,
  null as unknown as _Token,
];

describe('notification DTO schemas (project L1/L2/L4)', () => {
  it('keeps the parity markers referenced', () => {
    expect(_equivalenceMarkers).toHaveLength(8);
  });

  it('accepts the six locked tabs and rejects an unknown one', () => {
    for (const tab of ['all', 'likes', 'comments', 'follows', 'lists', 'accolades']) {
      expect(NotificationTabSchema.safeParse(tab).success).toBe(true);
    }
    expect(NotificationTabSchema.safeParse('mentions').success).toBe(false);
  });

  it('accepts a row with a null actor (system accolade) and a hydrated one', () => {
    const base = {
      id: '11111111-1111-1111-1111-111111111111',
      type: 'accolade_earned',
      category: 'accolades' as const,
      actor: null,
      targetType: 'accolade',
      targetId: '22222222-2222-2222-2222-222222222222',
      metadata: { name: 'Movie Critic', level: 1 },
      readAt: null,
      createdAt: '2026-05-30T00:00:00Z',
    };
    expect(NotificationItemSchema.safeParse(base).success).toBe(true);
    expect(
      NotificationItemSchema.safeParse({
        ...base,
        category: 'follows',
        type: 'follow',
        actor: {
          id: '33333333-3333-3333-3333-333333333333',
          username: 'jake',
          displayName: 'Jake',
        },
      }).success,
    ).toBe(true);
  });

  it('accepts a partial preferences update and a full preferences row', () => {
    expect(
      UpdateNotificationPreferencesRequestSchema.safeParse({ pushComments: false }).success,
    ).toBe(true);
    expect(
      NotificationPreferencesSchema.safeParse({
        pushComments: true,
        pushFriendRequests: false,
        pushAccolades: true,
      }).success,
    ).toBe(true);
  });

  it('rejects a push-token without a platform', () => {
    expect(
      RegisterPushTokenRequestSchema.safeParse({ token: 'ExponentPushToken[x]' }).success,
    ).toBe(false);
    expect(
      RegisterPushTokenRequestSchema.safeParse({ token: 'ExponentPushToken[x]', platform: 'ios' })
        .success,
    ).toBe(true);
  });

  it('accepts a full page with an unread count', () => {
    const page = { items: [], nextCursor: null, unreadCount: 4 };
    expect(NotificationPageSchema.parse(page)).toEqual(page);
  });

  it('validates the actor + category leaf schemas', () => {
    expect(NotificationCategorySchema.safeParse('follows').success).toBe(true);
    expect(NotificationCategorySchema.safeParse('all').success).toBe(false);
    expect(
      NotificationActorSchema.safeParse({
        id: '44444444-4444-4444-4444-444444444444',
        username: 'mia',
        displayName: 'Mia',
      }).success,
    ).toBe(true);
  });
});

describe('buildExpoPushMessages (project L3)', () => {
  const tokens = ['ExponentPushToken[a]', 'ExponentPushToken[b]'];

  it('returns [] when there are no tokens or no notifications', () => {
    expect(
      buildExpoPushMessages(
        [
          {
            type: 'comment',
            actorName: 'Jake',
            targetType: 'activity_event',
            targetId: 'x',
            metadata: {},
          },
        ],
        [],
      ),
    ).toEqual([]);
    expect(buildExpoPushMessages([], tokens)).toEqual([]);
  });

  it('builds one message per (notification, token) with the right copy and data', () => {
    const msgs = buildExpoPushMessages(
      [
        {
          type: 'comment',
          actorName: 'Jake',
          targetType: 'activity_event',
          targetId: 'p1',
          metadata: {},
        },
        { type: 'comment', actorName: 'Mia', targetType: 'ranking', targetId: 'l1', metadata: {} },
        {
          type: 'friend_request',
          actorName: 'Sam',
          targetType: null,
          targetId: null,
          metadata: {},
        },
        {
          type: 'accolade_earned',
          actorName: null,
          targetType: 'accolade',
          targetId: 'a1',
          metadata: { name: 'Movie Critic', level: 2 },
        },
      ],
      tokens,
    );
    // 4 notifications × 2 tokens.
    expect(msgs).toHaveLength(8);
    const first = msgs[0] as ExpoPushMessage;
    expect(first.to).toBe('ExponentPushToken[a]');
    expect(first.title).toBe('Jake');
    expect(first.body).toBe('commented on your post');
    expect(first.data).toEqual({ type: 'comment', targetType: 'activity_event', targetId: 'p1' });
    // list-comment body differs by target_type.
    expect(msgs.find((m) => m.body === 'commented on your list')).toBeDefined();
    // friend request copy.
    expect(msgs.find((m) => m.body === 'sent you a friend request')?.title).toBe('Sam');
    // accolade: system title, named body with level.
    const accolade = msgs.find((m) => m.title === 'Accolade earned!');
    expect(accolade?.body).toBe('You reached Movie Critic (Level 2)');
  });

  it('falls back to "Someone" when the actor name is missing', () => {
    const [msg] = buildExpoPushMessages(
      [
        {
          type: 'comment',
          actorName: null,
          targetType: 'activity_event',
          targetId: 'p',
          metadata: {},
        },
      ],
      ['ExponentPushToken[a]'],
    );
    expect(msg?.title).toBe('Someone');
  });
});
