// Rating create API call (the Phase 3 `ratings` edge function), used by the `+`
// rate-compose flow + post-detail "rate it too" (Step 13). The activity_events
// row + stats are the DB trigger's job (migration 0019).

import type { CreateRatingRequest, Rating } from '@legible/types';

import { apiFetch } from './client';

export function createRating(token: string, input: CreateRatingRequest): Promise<Rating> {
  return apiFetch<Rating>(token, 'ratings', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
