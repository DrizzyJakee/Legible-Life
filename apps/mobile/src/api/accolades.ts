// Accolades API calls (the `accolades` edge function, project K4/K5/K6). Plain
// async functions; screens wrap them with TanStack Query.

import type { AccoladeDetail, AccoladeOverview } from '@legible/types';

import { apiFetch } from './client';

/** GET /accolades/me — the viewer's overview grid + total + percentiles. */
export function fetchAccoladeOverview(token: string): Promise<AccoladeOverview> {
  return apiFetch<AccoladeOverview>(token, 'accolades/me');
}

/** GET /accolades/me/:family — the viewer's detail for one family. */
export function fetchAccoladeDetail(token: string, family: string): Promise<AccoladeDetail> {
  return apiFetch<AccoladeDetail>(token, `accolades/me/${encodeURIComponent(family)}`);
}

/** GET /accolades/user/:username — another user's overview. */
export function fetchAccoladesByUsername(
  token: string,
  username: string,
): Promise<AccoladeOverview> {
  return apiFetch<AccoladeOverview>(token, `accolades/user/${encodeURIComponent(username)}`);
}
