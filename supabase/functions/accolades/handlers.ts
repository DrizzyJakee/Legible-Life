// `accolades` edge-function handler logic. Pure with respect to the runtime: it
// uses the ports in ./types and returns Web `Response` objects. Typechecked by
// `tsc -p functions/tsconfig.json` — no `any`, no Deno-only imports.
//
// GET /accolades/me              -> AccoladeOverview (self; project K5/K6)
// GET /accolades/me/:family      -> AccoladeDetail (self; project K4)
// GET /accolades/user/:username  -> AccoladeOverview (other user; project K6)

import type { AccoladesContext } from './types.ts';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

/** GET /accolades/me — the viewer's own overview grid + total + percentiles. */
export async function handleGetMyAccolades(ctx: AccoladesContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const overview = await ctx.db.getOverview(user.id, user.id);
  return json(overview);
}

/** GET /accolades/me/:family — the viewer's detail for one family. */
export async function handleGetAccoladeDetail(
  ctx: AccoladesContext,
  family: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const detail = await ctx.db.getDetail(user.id, user.id, family);
  if (!detail) return fail(404, 'Accolade not found.');
  return json(detail);
}

/** GET /accolades/user/:username — another user's overview (public identity). */
export async function handleGetProfileAccolades(
  ctx: AccoladesContext,
  username: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const overview = await ctx.db.getOverviewByUsername(user.id, username);
  if (!overview) return fail(404, 'Profile not found.');
  return json(overview);
}
