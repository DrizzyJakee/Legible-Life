import type {
  AccoladeDefinition,
  AssertTrue,
  Category,
  Equals,
  Item,
  MediaAsset,
  MediaAttachment,
  MediaAttachmentRole,
  MediaAttachmentTarget,
  MediaModerationStatus,
  Profile,
  Rating,
  Ranking,
  RankingItem,
  Visibility,
} from '@legible/types';
import { describe, it } from 'vitest';
import type { z } from 'zod';

import type { AccoladeDefinitionSchema } from '../accolade';
import type { CategorySchema } from '../category';
import type { ItemSchema } from '../item';
import type {
  MediaAssetSchema,
  MediaAttachmentRoleSchema,
  MediaAttachmentSchema,
  MediaAttachmentTargetSchema,
  MediaModerationStatusSchema,
} from '../media';
import type { ProfileSchema } from '../profile';
import type { RankingItemSchema, RankingSchema } from '../ranking';
import type { RatingSchema } from '../rating';
import type { VisibilitySchema } from '../visibility';

/**
 * Compile-time equivalence checks. These assertions never run at runtime —
 * they exist so that any drift between `@legible/types` and a Zod schema's
 * `z.infer<T>` becomes a TypeScript error at typecheck time.
 *
 * Each line declares an unused type alias whose constraint is
 * `AssertTrue<Equals<HandWrittenType, z.infer<typeof Schema>>>`. A drift
 * (extra field, wrong nullability, wrong enum) fails compilation.
 */

type _Visibility = AssertTrue<Equals<Visibility, z.infer<typeof VisibilitySchema>>>;
type _Category = AssertTrue<Equals<Category, z.infer<typeof CategorySchema>>>;
type _Profile = AssertTrue<Equals<Profile, z.infer<typeof ProfileSchema>>>;
type _Item = AssertTrue<Equals<Item, z.infer<typeof ItemSchema>>>;
type _Rating = AssertTrue<Equals<Rating, z.infer<typeof RatingSchema>>>;
type _Ranking = AssertTrue<Equals<Ranking, z.infer<typeof RankingSchema>>>;
type _RankingItem = AssertTrue<Equals<RankingItem, z.infer<typeof RankingItemSchema>>>;
type _MediaAsset = AssertTrue<Equals<MediaAsset, z.infer<typeof MediaAssetSchema>>>;
type _MediaAttachment = AssertTrue<Equals<MediaAttachment, z.infer<typeof MediaAttachmentSchema>>>;
type _MediaAttachmentRole = AssertTrue<
  Equals<MediaAttachmentRole, z.infer<typeof MediaAttachmentRoleSchema>>
>;
type _MediaAttachmentTarget = AssertTrue<
  Equals<MediaAttachmentTarget, z.infer<typeof MediaAttachmentTargetSchema>>
>;
type _MediaModerationStatus = AssertTrue<
  Equals<MediaModerationStatus, z.infer<typeof MediaModerationStatusSchema>>
>;
type _AccoladeDefinition = AssertTrue<
  Equals<AccoladeDefinition, z.infer<typeof AccoladeDefinitionSchema>>
>;

// Reference the type aliases so eslint doesn't strip them as unused.
const _typeAliasesAreUsedAtCompileTime: ReadonlyArray<unknown> = [
  null as unknown as _Visibility,
  null as unknown as _Category,
  null as unknown as _Profile,
  null as unknown as _Item,
  null as unknown as _Rating,
  null as unknown as _Ranking,
  null as unknown as _RankingItem,
  null as unknown as _MediaAsset,
  null as unknown as _MediaAttachment,
  null as unknown as _MediaAttachmentRole,
  null as unknown as _MediaAttachmentTarget,
  null as unknown as _MediaModerationStatus,
  null as unknown as _AccoladeDefinition,
];

describe('compile-time equivalence', () => {
  it('placeholder runtime test — real assertions run at typecheck', () => {
    // The Equals<A,B> assertions above will fail to compile if any
    // hand-authored type drifts from its Zod schema's inferred type. This
    // runtime test exists only so vitest counts the file.
    if (_typeAliasesAreUsedAtCompileTime.length !== 13) {
      throw new Error('compile-time equivalence smoke marker count drift');
    }
  });
});
