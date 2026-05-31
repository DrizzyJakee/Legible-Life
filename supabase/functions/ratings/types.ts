// Runtime ports for the `ratings` edge function. Pure types so the handler
// logic (handlers.ts) typechecks under `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P3p). The activity_events + stats writes are owned by the DB
// triggers (migration 0019), NOT by these ports — the handler does only the
// upsert, tag/photo attach, and analytics emit.

import type { Captor } from '@legible/analytics';
import type { Category, Rating, Visibility } from '@legible/types';

export interface AuthedUser {
  id: string;
}

export interface UpsertRatingInput {
  userId: string;
  itemId: string;
  ratingValue: number;
  reviewText: string | null;
  visibility: Visibility;
  experiencedAt: string | null;
}

export interface UpdateRatingFields {
  ratingValue?: number;
  reviewText?: string | null;
  visibility?: Visibility;
  experiencedAt?: string | null;
}

export interface RatingsDbGateway {
  getItemCategory(itemId: string): Promise<Category | null>;
  assetOwner(assetId: string): Promise<string | null>;
  /** Upsert on (user_id, item_id); the AFTER trigger syncs the event + stats. */
  upsertRating(input: UpsertRatingInput): Promise<Rating>;
  getRatingOwner(id: string): Promise<string | null>;
  updateRating(id: string, fields: UpdateRatingFields): Promise<Rating | null>;
  deleteRating(id: string): Promise<boolean>;
  replaceTags(ratingId: string, tagIds: string[]): Promise<void>;
  replaceGalleryPhotos(ratingId: string, ownerId: string, assetIds: string[]): Promise<void>;
}

export interface RatingsContext {
  user: AuthedUser | null;
  db: RatingsDbGateway;
  analytics: Captor;
}
