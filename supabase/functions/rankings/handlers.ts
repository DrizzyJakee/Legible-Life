// `rankings` edge-function handler logic (create / edit / delete / detail /
// add-items / reorder / make-my-version / hub). Pure with respect to the runtime:
// shared @legible packages + the ports in ./types, returning Web `Response`.
// Typechecked by `tsc -p functions/tsconfig.json` — no `any`.
//
// Visibility (RLS + can_view_target), the one-per-ranking created_list event, the
// transactional reorder, and the clone are DB-enforced (0028/0029); this layer
// validates, maps the gateway outcome to HTTP, and emits the O2/O3/O4 events
// server-side (list_created / first_list_created / list_view_to_make_my_version).

import {
  emitFirstListCreated,
  emitListCreated,
  emitListViewToMakeMyVersion,
} from '@legible/analytics';
import type { ListsHubResponse, MakeMyVersionResponse } from '@legible/types';
import {
  AddRankingItemsRequestSchema,
  CreateRankingRequestSchema,
  ListsHubTabSchema,
  ReorderRankingRequestSchema,
  UpdateRankingRequestSchema,
} from '@legible/validators';

import type { CreateRankingArgs, RankingsContext, UpdateRankingArgs } from './types.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HUB_LIST_LIMIT = 30;
const HUB_RAIL_LIMIT = 10;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

const noContent = (): Response => new Response(null, { status: 204 });

/** POST /rankings */
export async function handleCreate(ctx: RankingsContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = CreateRankingRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid ranking.');

  const args: CreateRankingArgs = {
    userId: user.id,
    title: parsed.data.title,
    visibility: parsed.data.visibility,
    items: (parsed.data.items ?? []).map((it) => ({
      itemId: it.itemId,
      ...(it.note !== undefined ? { note: it.note } : {}),
    })),
    ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
    ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
    ...(parsed.data.coverMediaAssetId !== undefined
      ? { coverMediaAssetId: parsed.data.coverMediaAssetId }
      : {}),
  };
  const result = await ctx.db.createRanking(args);
  if (result.status === 'forbidden') return fail(403, 'You do not own that cover image.');

  emitListCreated(ctx.analytics, {
    category: result.category,
    itemCount: result.itemCount,
    visibility: result.visibility,
  });
  if (result.isFirstList) emitFirstListCreated(ctx.analytics, { rankingId: result.rankingId });
  return json({ rankingId: result.rankingId }, 201);
}

/** GET /rankings/:id */
export async function handleGetDetail(ctx: RankingsContext, id: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(id)) return fail(400, 'Invalid ranking id.');
  const detail = await ctx.db.getDetail(user.id, id);
  if (!detail) return fail(404, 'List not found.');
  return json(detail);
}

/** PATCH /rankings/:id */
export async function handleUpdate(
  ctx: RankingsContext,
  req: Request,
  id: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(id)) return fail(400, 'Invalid ranking id.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = UpdateRankingRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid update.');

  const fields: UpdateRankingArgs = {
    ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
    ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
    ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
    ...(parsed.data.visibility !== undefined ? { visibility: parsed.data.visibility } : {}),
    ...(parsed.data.coverMediaAssetId !== undefined
      ? { coverMediaAssetId: parsed.data.coverMediaAssetId }
      : {}),
  };
  const r = await ctx.db.updateRanking(user.id, id, fields);
  if (r === 'not_found') return fail(404, 'List not found.');
  if (r === 'forbidden') return fail(403, 'You can only edit your own list.');
  return noContent();
}

/** DELETE /rankings/:id */
export async function handleDelete(ctx: RankingsContext, id: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(id)) return fail(400, 'Invalid ranking id.');
  const r = await ctx.db.deleteRanking(user.id, id);
  if (r === 'not_found') return fail(404, 'List not found.');
  if (r === 'forbidden') return fail(403, 'You can only delete your own list.');
  return noContent();
}

/** POST /rankings/:id/items */
export async function handleAddItems(
  ctx: RankingsContext,
  req: Request,
  id: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(id)) return fail(400, 'Invalid ranking id.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = AddRankingItemsRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid items.');
  const items = parsed.data.items.map((it) => ({
    itemId: it.itemId,
    ...(it.note !== undefined ? { note: it.note } : {}),
  }));
  const r = await ctx.db.addItems(user.id, id, items);
  if (r === 'not_found') return fail(404, 'List not found.');
  if (r === 'forbidden') return fail(403, 'You can only add items to your own list.');
  return noContent();
}

/** PATCH /rankings/:id/reorder */
export async function handleReorder(
  ctx: RankingsContext,
  req: Request,
  id: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(id)) return fail(400, 'Invalid ranking id.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = ReorderRankingRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid reorder.');
  const r = await ctx.db.reorder(user.id, id, parsed.data.itemIds);
  if (r === 'not_found') return fail(404, 'List not found.');
  if (r === 'forbidden') return fail(403, 'You can only reorder your own list.');
  if (r === 'invalid') return fail(400, 'Reorder must be a permutation of the list items.');
  return noContent();
}

/** POST /rankings/:id/make-my-version */
export async function handleMakeMyVersion(ctx: RankingsContext, id: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(id)) return fail(400, 'Invalid ranking id.');
  const r = await ctx.db.makeMyVersion(user.id, id);
  if (r.status === 'not_found') return fail(404, 'List not found.');
  if (r.status === 'forbidden') return fail(403, 'You cannot copy this list.');
  emitListViewToMakeMyVersion(ctx.analytics, { sourceRankingId: id });
  const out: MakeMyVersionResponse = { rankingId: r.rankingId };
  return json(out, 201);
}

/** GET /rankings/hub?tab=featured|following|trending|friends */
export async function handleHub(ctx: RankingsContext, url: URL): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const parsedTab = ListsHubTabSchema.safeParse(url.searchParams.get('tab'));
  if (!parsedTab.success) return fail(400, 'Invalid hub tab.');
  const tab = parsedTab.data;
  const [lists, featuredByLegible] = await Promise.all([
    ctx.db.hub(user.id, tab, HUB_LIST_LIMIT),
    ctx.db.featuredByLegible(user.id, HUB_RAIL_LIMIT),
  ]);
  const body: ListsHubResponse = { tab, lists, featuredByLegible };
  return json(body);
}
