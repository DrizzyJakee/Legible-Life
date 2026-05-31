// Runtime ports for the `feed` edge function (GET /feed, GET /posts/:id). Pure
// types so handlers.ts typechecks under `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P5n). The privacy + scoring + counts live in the SECURITY DEFINER
// SQL functions (migration 0025); the gateway rpc-calls them and hydrates actor
// profiles / payloads / media. Supabase-backed impl is in runtime.ts (excluded).

import type { FeedItem, FeedTab, PostDetail } from '@legible/types';

export interface AuthedUser {
  id: string;
}

/** Decoded `GET /feed` query: tab + page size + the keyset from the cursor. */
export interface FeedPageQuery {
  viewer: string;
  tab: FeedTab;
  limit: number;
  beforeCreatedAt: string | null;
  beforeId: string | null;
}

export interface FeedDbGateway {
  /** One scored/scoped, hydrated page of feed items (already ordered). */
  feedPage(query: FeedPageQuery): Promise<FeedItem[]>;
  /** Full post detail, or null when the event is missing / not viewable. */
  getPost(viewer: string, eventId: string): Promise<PostDetail | null>;
}

export interface FeedContext {
  user: AuthedUser | null;
  db: FeedDbGateway;
}
