import { describe, expect, it, vi } from 'vitest';

import type { AnalyticsEvent, Captor } from '../index';
import {
  captureEvent,
  emitAccountCreated,
  emitCommentCreated,
  emitFeedSessionStarted,
  emitFirstFriendAdded,
  emitFirstListCreated,
  emitLikeCreated,
  emitListCreated,
  emitListViewToMakeMyVersion,
  emitProfileCompleted,
  emitProfileViewed,
  emitRatingCreated,
  emitSaveCreated,
  emitSaveFromFriendActivity,
  emitSaveFromList,
  emitSearchExecuted,
  noopCaptor,
} from '../index';

function spyCaptor(): { captor: Captor; events: AnalyticsEvent[] } {
  const events: AnalyticsEvent[] = [];
  return {
    events,
    captor: {
      capture(event) {
        events.push(event);
      },
    },
  };
}

describe('emitRatingCreated', () => {
  it('forwards exactly one rating_created event with structured properties', () => {
    const { captor, events } = spyCaptor();
    emitRatingCreated(captor, {
      itemId: '11111111-1111-4111-8111-111111111111',
      category: 'movie',
      ratingValue: 4.5,
      hasReview: true,
      photoCount: 2,
      visibility: 'friends',
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({
      name: 'rating_created',
      properties: {
        itemId: '11111111-1111-4111-8111-111111111111',
        category: 'movie',
        ratingValue: 4.5,
        hasReview: true,
        photoCount: 2,
        visibility: 'friends',
      },
    });
  });
});

describe('Phase 4 activation events', () => {
  it('emitAccountCreated forwards exactly one account_created event', () => {
    const { captor, events } = spyCaptor();
    emitAccountCreated(captor, { method: 'apple' });
    expect(events).toEqual([{ name: 'account_created', properties: { method: 'apple' } }]);
  });

  it('emitProfileCompleted forwards exactly one profile_completed event', () => {
    const { captor, events } = spyCaptor();
    emitProfileCompleted(captor, { hasAvatar: true });
    expect(events).toEqual([{ name: 'profile_completed', properties: { hasAvatar: true } }]);
  });

  it('emitFirstFriendAdded forwards exactly one first_friend_added event', () => {
    const { captor, events } = spyCaptor();
    emitFirstFriendAdded(captor, { friendId: '44444444-4444-4444-8444-444444444444' });
    expect(events).toEqual([
      {
        name: 'first_friend_added',
        properties: { friendId: '44444444-4444-4444-8444-444444444444' },
      },
    ]);
  });
});

describe('Phase 5 feed/post engagement events', () => {
  const ACTIVITY = '55555555-5555-4555-8555-555555555555';
  const AUTHOR = '66666666-6666-4666-8666-666666666666';

  it('emitFeedSessionStarted forwards exactly one feed_session_started event', () => {
    const { captor, events } = spyCaptor();
    emitFeedSessionStarted(captor, { tab: 'friends' });
    expect(events).toEqual([{ name: 'feed_session_started', properties: { tab: 'friends' } }]);
  });

  it('emitLikeCreated forwards exactly one like_created event', () => {
    const { captor, events } = spyCaptor();
    emitLikeCreated(captor, { activityEventId: ACTIVITY, authorId: AUTHOR });
    expect(events).toEqual([
      { name: 'like_created', properties: { activityEventId: ACTIVITY, authorId: AUTHOR } },
    ]);
  });

  it('emitCommentCreated carries the isReply discriminant', () => {
    const { captor, events } = spyCaptor();
    emitCommentCreated(captor, { activityEventId: ACTIVITY, isReply: true });
    expect(events).toEqual([
      { name: 'comment_created', properties: { activityEventId: ACTIVITY, isReply: true } },
    ]);
  });

  it('emitSaveCreated forwards exactly one save_created event', () => {
    const { captor, events } = spyCaptor();
    emitSaveCreated(captor, { targetType: 'item', targetId: ACTIVITY });
    expect(events).toEqual([
      { name: 'save_created', properties: { targetType: 'item', targetId: ACTIVITY } },
    ]);
  });

  it('emitSaveFromFriendActivity carries the discovery-loop attribution (O4)', () => {
    const { captor, events } = spyCaptor();
    emitSaveFromFriendActivity(captor, {
      targetId: ACTIVITY,
      sourceUserId: AUTHOR,
      sourceActivityId: ACTIVITY,
    });
    expect(events).toEqual([
      {
        name: 'save_from_friend_activity',
        properties: { targetId: ACTIVITY, sourceUserId: AUTHOR, sourceActivityId: ACTIVITY },
      },
    ]);
  });
});

describe('Phase 6 search event', () => {
  it('emitSearchExecuted forwards exactly one search_executed event with structured props', () => {
    const { captor, events } = spyCaptor();
    emitSearchExecuted(captor, { tab: 'titles', queryLength: 4, resultCount: 12 });
    expect(events).toEqual([
      { name: 'search_executed', properties: { tab: 'titles', queryLength: 4, resultCount: 12 } },
    ]);
  });

  it('carries only tab/queryLength/resultCount — never the raw query text (PII)', () => {
    const { captor, events } = spyCaptor();
    emitSearchExecuted(captor, { tab: 'people', queryLength: 7, resultCount: 0 });
    const event = events[0];
    expect(event?.name).toBe('search_executed');
    if (event?.name === 'search_executed') {
      expect(Object.keys(event.properties).sort()).toEqual(['queryLength', 'resultCount', 'tab']);
    }
    // No raw `"query"` key is ever serialized (only queryLength).
    expect(JSON.stringify(event)).not.toContain('"query"');
  });
});

describe('Phase 7 lists/rankings events', () => {
  const RANKING = '77777777-7777-4777-8777-777777777777';
  const ITEM = '88888888-8888-4888-8888-888888888888';

  it('emitFirstListCreated forwards exactly one first_list_created event (O2)', () => {
    const { captor, events } = spyCaptor();
    emitFirstListCreated(captor, { rankingId: RANKING });
    expect(events).toEqual([{ name: 'first_list_created', properties: { rankingId: RANKING } }]);
  });

  it('emitListCreated carries category/itemCount/visibility (O3)', () => {
    const { captor, events } = spyCaptor();
    emitListCreated(captor, { category: 'restaurant', itemCount: 5, visibility: 'public' });
    expect(events).toEqual([
      {
        name: 'list_created',
        properties: { category: 'restaurant', itemCount: 5, visibility: 'public' },
      },
    ]);
  });

  it('emitListCreated allows a null category for a mixed list', () => {
    const { captor, events } = spyCaptor();
    emitListCreated(captor, { category: null, itemCount: 3, visibility: 'friends' });
    expect(events[0]).toEqual({
      name: 'list_created',
      properties: { category: null, itemCount: 3, visibility: 'friends' },
    });
  });

  it('emitSaveFromList carries the source ranking + item, never raw text (O4)', () => {
    const { captor, events } = spyCaptor();
    emitSaveFromList(captor, { sourceRankingId: RANKING, itemId: ITEM });
    expect(events).toEqual([
      { name: 'save_from_list', properties: { sourceRankingId: RANKING, itemId: ITEM } },
    ]);
    expect(JSON.stringify(events[0])).not.toContain('title');
  });

  it('emitListViewToMakeMyVersion forwards exactly one event (O4)', () => {
    const { captor, events } = spyCaptor();
    emitListViewToMakeMyVersion(captor, { sourceRankingId: RANKING });
    expect(events).toEqual([
      { name: 'list_view_to_make_my_version', properties: { sourceRankingId: RANKING } },
    ]);
  });
});

describe('Phase 8 profile event', () => {
  it('emitProfileViewed forwards exactly one profile_viewed event (O3)', () => {
    const { captor, events } = spyCaptor();
    emitProfileViewed(captor, { isOwnProfile: true });
    expect(events).toEqual([{ name: 'profile_viewed', properties: { isOwnProfile: true } }]);
  });

  it('carries only isOwnProfile — no username / viewed-id / PII', () => {
    const { captor, events } = spyCaptor();
    emitProfileViewed(captor, { isOwnProfile: false });
    const event = events[0];
    expect(event?.name).toBe('profile_viewed');
    if (event?.name === 'profile_viewed') {
      expect(Object.keys(event.properties)).toEqual(['isOwnProfile']);
    }
    const json = JSON.stringify(event);
    expect(json).not.toContain('username');
    expect(json).not.toContain('userId');
  });
});

describe('captureEvent', () => {
  it('invokes the captor exactly once per event', () => {
    const capture = vi.fn();
    const captor: Captor = { capture };
    captureEvent(captor, {
      name: 'rating_created',
      properties: {
        itemId: '22222222-2222-4222-8222-222222222222',
        category: 'book',
        ratingValue: 5,
        hasReview: false,
        photoCount: 0,
        visibility: 'public',
      },
    });
    expect(capture).toHaveBeenCalledTimes(1);
  });
});

describe('noopCaptor', () => {
  it('is safe to call and discards the event', () => {
    expect(() =>
      noopCaptor.capture({
        name: 'rating_created',
        properties: {
          itemId: '33333333-3333-4333-8333-333333333333',
          category: 'album',
          ratingValue: 3,
          hasReview: false,
          photoCount: 0,
          visibility: 'private',
        },
      }),
    ).not.toThrow();
  });
});
