import { describe, expect, it } from 'vitest';

import { AccoladeDefinitionSchema } from '../accolade';
import {
  CreateCustomItemRequestSchema,
  ImportExternalItemRequestSchema,
  ItemSchema,
  ItemSearchResultSchema,
} from '../item';
import {
  AttachMediaRequestSchema,
  CompleteMediaUploadRequestSchema,
  CreateMediaUploadUrlRequestSchema,
  MediaAssetSchema,
  MediaAttachmentSchema,
} from '../media';
import {
  ProfileSchema,
  PublicProfileSchema,
  UpdateProfileRequestSchema,
  UsernameSchema,
} from '../profile';
import { RankingItemSchema, RankingSchema } from '../ranking';
import {
  CreateRatingRequestSchema,
  RatingSchema,
  RatingValueSchema,
  UpdateRatingRequestSchema,
} from '../rating';
import { FriendRequestInputSchema, SuggestionResultSchema } from '../social';

import {
  accoladeDefinitionFixture,
  attachMediaRequestFixture,
  completeMediaUploadRequestFixture,
  createCustomItemRequestFixture,
  createMediaUploadUrlRequestFixture,
  createRatingRequestFixture,
  importExternalItemRequestFixture,
  itemFixture,
  itemSearchResultFixture,
  mediaAssetFixture,
  mediaAttachmentFixture,
  profileFixture,
  publicProfileFixture,
  rankingFixture,
  rankingItemFixture,
  ratingFixture,
  suggestionResultFixture,
  updateProfileRequestFixture,
  updateRatingRequestFixture,
} from './fixtures';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

describe('schemas — happy path', () => {
  it('parses a Profile fixture', () => {
    expect(ProfileSchema.parse(profileFixture)).toEqual(profileFixture);
  });

  it('parses an Item fixture', () => {
    expect(ItemSchema.parse(itemFixture)).toEqual(itemFixture);
  });

  it('parses a Rating fixture', () => {
    expect(RatingSchema.parse(ratingFixture)).toEqual(ratingFixture);
  });

  it('parses a Ranking fixture', () => {
    expect(RankingSchema.parse(rankingFixture)).toEqual(rankingFixture);
  });

  it('parses a RankingItem fixture', () => {
    expect(RankingItemSchema.parse(rankingItemFixture)).toEqual(rankingItemFixture);
  });

  it('parses a MediaAsset fixture', () => {
    expect(MediaAssetSchema.parse(mediaAssetFixture)).toEqual(mediaAssetFixture);
  });

  it('parses a MediaAttachment fixture', () => {
    expect(MediaAttachmentSchema.parse(mediaAttachmentFixture)).toEqual(mediaAttachmentFixture);
  });

  it('parses an AccoladeDefinition fixture', () => {
    expect(AccoladeDefinitionSchema.parse(accoladeDefinitionFixture)).toEqual(
      accoladeDefinitionFixture,
    );
  });
});

describe('schemas — sad paths', () => {
  it('rejects a Profile with a missing required field', () => {
    const tampered = { ...profileFixture } as Record<string, unknown>;
    delete tampered.username;
    expect(() => ProfileSchema.parse(tampered)).toThrow();
  });

  it('rejects a Profile with an invalid visibility value', () => {
    const tampered = { ...profileFixture, default_visibility: 'everyone' };
    expect(() => ProfileSchema.parse(tampered)).toThrow();
  });

  it('rejects an Item with an unsupported category', () => {
    const tampered = { ...itemFixture, category: 'magazine' };
    expect(() => ItemSchema.parse(tampered)).toThrow();
  });

  it('accepts 0 as a valid rating (continuous-rating-scale)', () => {
    expect(RatingValueSchema.parse(0.0)).toBe(0);
  });

  it('rejects a Rating above the maximum value', () => {
    expect(() => RatingValueSchema.parse(5.5)).toThrow();
  });

  it('rejects a Rating that is not a hundredth-step', () => {
    expect(() => RatingValueSchema.parse(3.755)).toThrow();
  });

  it('rejects a MediaAsset with an unknown moderation status', () => {
    const tampered = { ...mediaAssetFixture, moderation_status: 'idk' };
    expect(() => MediaAssetSchema.parse(tampered)).toThrow();
  });

  it('rejects a MediaAttachment with an unknown role', () => {
    const tampered = { ...mediaAttachmentFixture, role: 'banner' };
    expect(() => MediaAttachmentSchema.parse(tampered)).toThrow();
  });

  it('rejects a RankingItem with a negative position', () => {
    const tampered = { ...rankingItemFixture, position: -1 };
    expect(() => RankingItemSchema.parse(tampered)).toThrow();
  });

  it('rejects an AccoladeDefinition with level 0', () => {
    const tampered = { ...accoladeDefinitionFixture, level: 0 };
    expect(() => AccoladeDefinitionSchema.parse(tampered)).toThrow();
  });
});

describe('media DTOs — happy path', () => {
  it('parses a CreateMediaUploadUrlRequest fixture', () => {
    expect(CreateMediaUploadUrlRequestSchema.parse(createMediaUploadUrlRequestFixture)).toEqual(
      createMediaUploadUrlRequestFixture,
    );
  });

  it('parses a CompleteMediaUploadRequest fixture', () => {
    expect(CompleteMediaUploadRequestSchema.parse(completeMediaUploadRequestFixture)).toEqual(
      completeMediaUploadRequestFixture,
    );
  });

  it('parses an AttachMediaRequest fixture', () => {
    expect(AttachMediaRequestSchema.parse(attachMediaRequestFixture)).toEqual(
      attachMediaRequestFixture,
    );
  });

  it('accepts an upload request without an optional intendedTargetType', () => {
    const { intendedTargetType: _omit, ...rest } = createMediaUploadUrlRequestFixture;
    expect(CreateMediaUploadUrlRequestSchema.parse(rest)).toEqual(rest);
  });
});

describe('media DTOs — sad paths', () => {
  it('rejects an upload request with a disallowed MIME type', () => {
    const tampered = { ...createMediaUploadUrlRequestFixture, mimeType: 'image/gif' };
    expect(() => CreateMediaUploadUrlRequestSchema.parse(tampered)).toThrow();
  });

  it('rejects an upload request with byteSize 0', () => {
    const tampered = { ...createMediaUploadUrlRequestFixture, byteSize: 0 };
    expect(() => CreateMediaUploadUrlRequestSchema.parse(tampered)).toThrow();
  });

  it('rejects an upload request over the 15 MB limit', () => {
    const tampered = { ...createMediaUploadUrlRequestFixture, byteSize: MAX_UPLOAD_BYTES + 1 };
    expect(() => CreateMediaUploadUrlRequestSchema.parse(tampered)).toThrow();
  });

  it('rejects an attach request with an unknown target type', () => {
    const tampered = { ...attachMediaRequestFixture, targetType: 'galaxy' };
    expect(() => AttachMediaRequestSchema.parse(tampered)).toThrow();
  });

  it('rejects an attach request with an unknown role', () => {
    const tampered = { ...attachMediaRequestFixture, role: 'banner' };
    expect(() => AttachMediaRequestSchema.parse(tampered)).toThrow();
  });

  it('rejects an attach request with a non-UUID mediaAssetId', () => {
    const tampered = { ...attachMediaRequestFixture, mediaAssetId: 'not-a-uuid' };
    expect(() => AttachMediaRequestSchema.parse(tampered)).toThrow();
  });
});

describe('rating/item request DTOs — happy path', () => {
  it('parses a CreateRatingRequest fixture', () => {
    expect(CreateRatingRequestSchema.parse(createRatingRequestFixture)).toEqual(
      createRatingRequestFixture,
    );
  });

  it('parses an UpdateRatingRequest fixture', () => {
    expect(UpdateRatingRequestSchema.parse(updateRatingRequestFixture)).toEqual(
      updateRatingRequestFixture,
    );
  });

  it('accepts a CreateRatingRequest with no optional fields', () => {
    const minimal = {
      itemId: createRatingRequestFixture.itemId,
      ratingValue: 3.0,
      visibility: 'private',
    };
    expect(CreateRatingRequestSchema.parse(minimal)).toEqual(minimal);
  });

  it('accepts exactly six photos', () => {
    const ids = Array.from({ length: 6 }, (_v, i) => `0000000${i}-0000-4000-8000-000000000000`);
    const req = { ...createRatingRequestFixture, mediaAssetIds: ids };
    expect(CreateRatingRequestSchema.parse(req).mediaAssetIds).toHaveLength(6);
  });

  it('parses an ImportExternalItemRequest fixture', () => {
    expect(ImportExternalItemRequestSchema.parse(importExternalItemRequestFixture)).toEqual(
      importExternalItemRequestFixture,
    );
  });

  it('parses a CreateCustomItemRequest fixture', () => {
    expect(CreateCustomItemRequestSchema.parse(createCustomItemRequestFixture)).toEqual(
      createCustomItemRequestFixture,
    );
  });

  it('parses an ItemSearchResult fixture', () => {
    expect(ItemSearchResultSchema.parse(itemSearchResultFixture)).toEqual(itemSearchResultFixture);
  });
});

describe('rating/item request DTOs — sad paths (D7)', () => {
  it('rejects a CreateRatingRequest with a missing itemId', () => {
    const { itemId: _omit, ...rest } = createRatingRequestFixture;
    expect(() => CreateRatingRequestSchema.parse(rest)).toThrow();
  });

  it('rejects a ratingValue out of range', () => {
    expect(() =>
      CreateRatingRequestSchema.parse({ ...createRatingRequestFixture, ratingValue: 5.5 }),
    ).toThrow();
  });

  it('rejects a non-hundredth-step ratingValue', () => {
    expect(() =>
      CreateRatingRequestSchema.parse({ ...createRatingRequestFixture, ratingValue: 4.875 }),
    ).toThrow();
  });

  it('rejects a visibility outside the enum', () => {
    expect(() =>
      CreateRatingRequestSchema.parse({ ...createRatingRequestFixture, visibility: 'everyone' }),
    ).toThrow();
  });

  it('rejects more than six photos', () => {
    const ids = Array.from({ length: 7 }, (_v, i) => `0000000${i}-0000-4000-8000-000000000000`);
    expect(() =>
      CreateRatingRequestSchema.parse({ ...createRatingRequestFixture, mediaAssetIds: ids }),
    ).toThrow();
  });

  it('rejects an unknown import provider', () => {
    expect(() =>
      ImportExternalItemRequestSchema.parse({
        ...importExternalItemRequestFixture,
        provider: 'imdb',
      }),
    ).toThrow();
  });

  it('rejects a create-custom item with an unknown category', () => {
    expect(() =>
      CreateCustomItemRequestSchema.parse({ ...createCustomItemRequestFixture, category: 'film' }),
    ).toThrow();
  });

  it('rejects a create-custom item with an empty title', () => {
    expect(() =>
      CreateCustomItemRequestSchema.parse({ ...createCustomItemRequestFixture, title: '' }),
    ).toThrow();
  });
});

describe('profile/social DTOs — happy path', () => {
  it('parses an UpdateProfileRequest fixture', () => {
    expect(UpdateProfileRequestSchema.parse(updateProfileRequestFixture)).toEqual(
      updateProfileRequestFixture,
    );
  });

  it('accepts an UpdateProfileRequest with a single field', () => {
    expect(UpdateProfileRequestSchema.parse({ bio: null })).toEqual({ bio: null });
  });

  it('parses a PublicProfile fixture', () => {
    expect(PublicProfileSchema.parse(publicProfileFixture)).toEqual(publicProfileFixture);
  });

  it('parses a SuggestionResult fixture', () => {
    expect(SuggestionResultSchema.parse(suggestionResultFixture)).toEqual(suggestionResultFixture);
  });

  it('accepts valid usernames (lowercase alnum + underscore, 3–20)', () => {
    for (const u of ['abc', 'jake_m', 'a_1', 'user_name_2024_xyz']) {
      expect(UsernameSchema.parse(u)).toBe(u);
    }
  });

  it('parses a FriendRequestInput fixture', () => {
    const input = { addresseeId: publicProfileFixture.id };
    expect(FriendRequestInputSchema.parse(input)).toEqual(input);
  });
});

describe('profile/social DTOs — sad paths (B3 + self/shape)', () => {
  it('rejects a username shorter than 3 chars', () => {
    expect(() => UsernameSchema.parse('ab')).toThrow();
  });

  it('rejects a username longer than 20 chars', () => {
    expect(() => UsernameSchema.parse('a'.repeat(21))).toThrow();
  });

  it('rejects an uppercase username', () => {
    expect(() => UsernameSchema.parse('Jake')).toThrow();
  });

  it('rejects a username with disallowed characters', () => {
    for (const u of ['jake!', 'ja ke', 'jaké', 'jake-m', 'jake.m']) {
      expect(() => UsernameSchema.parse(u)).toThrow();
    }
  });

  it('rejects an empty UpdateProfileRequest', () => {
    expect(() => UpdateProfileRequestSchema.parse({})).toThrow();
  });

  it('rejects an UpdateProfileRequest with a bad defaultVisibility', () => {
    expect(() => UpdateProfileRequestSchema.parse({ defaultVisibility: 'everyone' })).toThrow();
  });

  it('rejects an UpdateProfileRequest with an invalid username', () => {
    expect(() => UpdateProfileRequestSchema.parse({ username: 'NO' })).toThrow();
  });

  it('rejects a FriendRequestInput with a non-UUID addresseeId', () => {
    expect(() => FriendRequestInputSchema.parse({ addresseeId: 'not-a-uuid' })).toThrow();
  });

  it('rejects a SuggestionResult with an unknown reason', () => {
    expect(() =>
      SuggestionResultSchema.parse({ ...suggestionResultFixture, reason: 'because' }),
    ).toThrow();
  });
});

describe('rating value — 0.01 scale (rating-precise-entry)', () => {
  // RP6 — accepts in-range hundredth-steps, including 0, two-decimal values, and 5.0.
  it.each([0, 0.05, 0.1, 0.3, 2.9, 4.7, 4.82, 5.0])('accepts %p', (v) => {
    expect(RatingValueSchema.parse(v)).toBe(v);
  });

  // RP6 — rejects out-of-range, sub-hundredth (3-dp), and NaN. Note 4.82/4.87 are
  // now VALID (the old tenth-step rule rejected them); 4.825 is the new boundary.
  it.each([-0.1, 5.1, 4.825, 4.875, NaN])('rejects %p', (v) => {
    expect(() => RatingValueSchema.parse(v)).toThrow();
  });

  // RP6 — float-tolerant: binary-inexact hundredths must NOT be rejected by IEEE-754
  // error (an exact `Math.round(n * 100) === n * 100` check would reject these).
  it.each([0.07, 0.29, 4.82])('accepts the binary-inexact hundredth %p (float tolerance)', (v) => {
    expect(RatingValueSchema.parse(v)).toBe(v);
  });

  // RP6 — pre-existing tenth- and half-step values stay valid (back-compat).
  it.each([0.5, 4.5, 4.7, 5.0])('still accepts the legacy %p', (v) => {
    expect(RatingValueSchema.parse(v)).toBe(v);
  });

  it('accepts every hundredth-step across 0–5', () => {
    for (let i = 0; i <= 500; i += 1) {
      const v = i / 100;
      expect(RatingValueSchema.parse(v)).toBe(v);
    }
  });

  // RP11 — the refinement message names the new step.
  it('reports a "multiple of 0.01" message for a sub-hundredth value', () => {
    const result = RatingValueSchema.safeParse(4.825);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('rating_value must be a multiple of 0.01');
    }
  });
});

describe('rating request DTOs — 0.01 scale (rating-precise-entry)', () => {
  // RP7 — DTOs accept 4.82 and 0, reject 4.825 and 5.1, on both create and update.
  it.each([4.82, 0])('CreateRatingRequest accepts ratingValue %p', (ratingValue) => {
    expect(() =>
      CreateRatingRequestSchema.parse({ ...createRatingRequestFixture, ratingValue }),
    ).not.toThrow();
  });

  it.each([4.825, 5.1])('CreateRatingRequest rejects ratingValue %p', (ratingValue) => {
    expect(() =>
      CreateRatingRequestSchema.parse({ ...createRatingRequestFixture, ratingValue }),
    ).toThrow();
  });

  it.each([4.82, 0])('UpdateRatingRequest accepts ratingValue %p', (ratingValue) => {
    expect(() =>
      UpdateRatingRequestSchema.parse({ ...updateRatingRequestFixture, ratingValue }),
    ).not.toThrow();
  });

  it.each([4.825, 5.1])('UpdateRatingRequest rejects ratingValue %p', (ratingValue) => {
    expect(() =>
      UpdateRatingRequestSchema.parse({ ...updateRatingRequestFixture, ratingValue }),
    ).toThrow();
  });
});
