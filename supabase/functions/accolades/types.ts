// Runtime ports for the `accolades` edge function (project K4/K5/K6). Pure types
// so handlers.ts typechecks under `tsc -p functions/tsconfig.json` — no `any`, no
// Deno-only imports. The XP/level/percentile logic lives in the 0031
// SECURITY DEFINER SQL functions; the gateway rpc-calls them and shapes the DTOs.

import type { AccoladeDetail, AccoladeOverview } from '@legible/types';

export interface AuthedUser {
  id: string;
}

export interface AccoladesDbGateway {
  /** Overview for a target user id (project K5/K6). */
  getOverview(viewer: string, targetId: string): Promise<AccoladeOverview>;
  /** Overview for a target by username; null when the username is unknown. */
  getOverviewByUsername(viewer: string, username: string): Promise<AccoladeOverview | null>;
  /** Detail for one family; null when the family is unknown (project K4). */
  getDetail(viewer: string, targetId: string, family: string): Promise<AccoladeDetail | null>;
}

export interface AccoladesContext {
  user: AuthedUser | null;
  db: AccoladesDbGateway;
}
