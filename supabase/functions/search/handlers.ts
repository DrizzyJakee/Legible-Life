// `search` edge-function handler logic. Pure with respect to the runtime: it
// uses the shared @legible packages and the ports in ./types, and returns Web
// `Response` objects. Typechecked by `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P6s) — no `any`, no Deno-only imports.
//
// GET /search?q=&tab=top|people|lists|titles|places → local results only; never
// awaits a provider call (project I4). For Titles/Places the body carries a
// `sparse` flag (local count < N) so the client fires the non-blocking external
// second pass. GET /search?...&external=1 → that second pass (provider search).
// Emits `search_executed` server-side with { tab, queryLength, resultCount } —
// never the raw query text (project O3 / I5).

import { emitSearchExecuted } from '@legible/analytics';
import type { SearchListResponse, SearchResult, SearchTopResponse } from '@legible/types';
import {
  isSearchQueryLongEnough,
  SearchTabSchema,
  shouldFallBackExternal,
} from '@legible/validators';

import type { SearchContext } from './types.ts';

/** Per-tab result cap. */
const TAB_LIMIT = 25;
/** Top tab section caps — People first + prominent (project I2). */
const TOP_PEOPLE_CAP = 5;
const TOP_LISTS_CAP = 3;
const TOP_TITLES_CAP = 3;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

/** GET /search?q=&tab= — local first pass (top sectioned; per-tab + sparse). */
export async function handleSearch(ctx: SearchContext, url: URL): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const parsedTab = SearchTabSchema.safeParse(url.searchParams.get('tab'));
  if (!parsedTab.success) return fail(400, 'Invalid search tab.');
  const tab = parsedTab.data;
  const q = (url.searchParams.get('q') ?? '').trim();

  // Below the minimum query length: return empty WITHOUT a DB hit (P6v). No
  // search_executed — no search ran.
  if (!isSearchQueryLongEnough(q)) {
    if (tab === 'top') {
      const empty: SearchTopResponse = { sections: { people: [], lists: [], titles: [] } };
      return json(empty);
    }
    const empty: SearchListResponse = { results: [], sparse: false };
    return json(empty);
  }

  if (tab === 'top') {
    // Sectioned, People-first (scope decision 3). One round trip per section,
    // capped — never awaits a provider call.
    const [people, lists, titles] = await Promise.all([
      ctx.db.searchPeople(user.id, q, TOP_PEOPLE_CAP),
      ctx.db.searchLists(user.id, q, TOP_LISTS_CAP),
      ctx.db.searchTitles(user.id, q, TOP_TITLES_CAP),
    ]);
    const body: SearchTopResponse = { sections: { people, lists, titles } };
    emitSearchExecuted(ctx.captor, {
      tab,
      queryLength: q.length,
      resultCount: people.length + lists.length + titles.length,
    });
    return json(body);
  }

  let results: SearchResult[];
  if (tab === 'people') results = await ctx.db.searchPeople(user.id, q, TAB_LIMIT);
  else if (tab === 'lists') results = await ctx.db.searchLists(user.id, q, TAB_LIMIT);
  else if (tab === 'titles') results = await ctx.db.searchTitles(user.id, q, TAB_LIMIT);
  else results = await ctx.db.searchPlaces(user.id, q, TAB_LIMIT);

  // sparse signals the client to fire the non-blocking external pass (I4); the
  // local results above are returned immediately regardless.
  const sparse = shouldFallBackExternal(results.length, tab);
  emitSearchExecuted(ctx.captor, { tab, queryLength: q.length, resultCount: results.length });
  const body: SearchListResponse = { results, sparse };
  return json(body);
}

/** GET /search?...&external=1 — the non-blocking external second pass (I4). */
export async function handleSearchExternal(ctx: SearchContext, url: URL): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const parsedTab = SearchTabSchema.safeParse(url.searchParams.get('tab'));
  if (!parsedTab.success) return fail(400, 'Invalid search tab.');
  const tab = parsedTab.data;
  if (tab !== 'titles' && tab !== 'places') {
    return fail(400, 'External fallback is only available for the titles and places tabs.');
  }

  const q = (url.searchParams.get('q') ?? '').trim();
  if (!isSearchQueryLongEnough(q)) {
    const empty: SearchListResponse = { results: [], sparse: false };
    return json(empty);
  }

  const results: SearchResult[] = await ctx.providers.searchExternal(tab, q);
  const body: SearchListResponse = { results, sparse: false };
  return json(body);
}
