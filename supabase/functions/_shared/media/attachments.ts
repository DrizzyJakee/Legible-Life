import type { MediaAttachmentRole } from '@legible/types';

import { ATTACH_ROLE_LIMITS } from './constants.ts';

/** The MVP cap for a given attachment role, or undefined if uncapped. */
export function attachmentRoleLimit(role: MediaAttachmentRole): number | undefined {
  return ATTACH_ROLE_LIMITS[role];
}

/**
 * True when adding one more attachment of `role` to a target that already has
 * `currentCount` would exceed the MVP per-role cap (avatar 1 / cover 1 /
 * gallery 6). Uncapped roles never exceed.
 */
export function exceedsRoleLimit(role: MediaAttachmentRole, currentCount: number): boolean {
  const limit = ATTACH_ROLE_LIMITS[role];
  return limit !== undefined && currentCount >= limit;
}
