// Feed + post-detail API calls (the `feed` edge function). Plain async
// functions; screens wrap them with TanStack Query.

import type { FeedPage, FeedTab, PostDetail } from '@legible/types';

import { apiFetch } from './client';

export function fetchFeed(token: string, tab: FeedTab, cursor?: string | null): Promise<FeedPage> {
  const qs = new URLSearchParams({ tab });
  if (cursor) qs.set('cursor', cursor);
  return apiFetch<FeedPage>(token, `feed?${qs.toString()}`);
}

export function fetchPost(token: string, activityEventId: string): Promise<PostDetail> {
  return apiFetch<PostDetail>(token, `feed/posts/${activityEventId}`);
}
