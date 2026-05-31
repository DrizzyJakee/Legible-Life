// `feed` edge-function handler logic. Pure with respect to the runtime: shared
// @legible packages + the ports in ./types, returning Web `Response`.
// Typechecked by `tsc -p functions/tsconfig.json` (ACCEPTANCE P5n) — no `any`.
//
// GET /feed?tab=friends|following|fyp&cursor= → a FeedPage (opaque cursor on the
// last item's (created_at, id)). GET /posts/:activityEventId → PostDetail, 404
// when missing/not viewable. All scoping (can_view + mutes + FYP scoring) lives
// in the SQL functions the gateway calls.

import type { FeedItem } from '@legible/types';
import { decodeCursor, encodeCursor, FeedTabSchema } from '@legible/validators';

import type { FeedContext } from './types.ts';

/** Default feed page size; the opaque cursor advances by (created_at, id). */
export const FEED_PAGE_SIZE = 20;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

/** GET /feed?tab=&cursor= */
export async function handleFeed(ctx: FeedContext, url: URL): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const parsedTab = FeedTabSchema.safeParse(url.searchParams.get('tab'));
  if (!parsedTab.success) return fail(400, 'Invalid feed tab.');

  let beforeCreatedAt: string | null = null;
  let beforeId: string | null = null;
  const cursorRaw = url.searchParams.get('cursor');
  if (cursorRaw) {
    const cursor = decodeCursor(cursorRaw);
    if (!cursor) return fail(400, 'Invalid cursor.');
    beforeCreatedAt = cursor.createdAt;
    beforeId = cursor.id;
  }

  const items = await ctx.db.feedPage({
    viewer: user.id,
    tab: parsedTab.data,
    limit: FEED_PAGE_SIZE,
    beforeCreatedAt,
    beforeId,
  });

  // Friends/Following are ordered by (created_at, id) so the opaque keyset
  // cursor paginates them stably (F7). FYP is a single scored window in MVP —
  // a (created_at, id) cursor cannot delimit a score-ordered set without
  // duplicates/skips — so it returns no nextCursor (no second page to dup).
  let nextCursor: string | null = null;
  if (parsedTab.data !== 'fyp' && items.length === FEED_PAGE_SIZE) {
    const last: FeedItem | undefined = items[items.length - 1];
    if (last) nextCursor = encodeCursor({ createdAt: last.createdAt, id: last.id });
  }

  return json({ items, nextCursor }, 200);
}

/** GET /posts/:activityEventId */
export async function handleGetPost(ctx: FeedContext, eventId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(eventId)) return fail(400, 'Invalid post id.');

  const post = await ctx.db.getPost(user.id, eventId);
  if (!post) return fail(404, 'Post not found.');
  return json(post, 200);
}
