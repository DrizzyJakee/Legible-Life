import type {
  AccoladeDefinition,
  AttachMediaRequest,
  CompleteMediaUploadRequest,
  CreateCustomItemRequest,
  CreateMediaUploadUrlRequest,
  CreateRatingRequest,
  ImportExternalItemRequest,
  Item,
  ItemSearchResult,
  MediaAsset,
  MediaAttachment,
  Profile,
  PublicProfile,
  Rating,
  Ranking,
  RankingItem,
  SuggestionResult,
  UpdateProfileRequest,
  UpdateRatingRequest,
} from '@legible/types';

/** Stable reference fixtures used by both runtime parsing tests and Equals checks. */

const ISO = '2026-05-28T00:00:00.000Z';
const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

export const profileFixture: Profile = {
  id: UUID_A,
  username: 'jake',
  display_name: 'Jake Miller',
  bio: null,
  avatar_url: null,
  location_label: 'NYC',
  default_visibility: 'friends',
  is_creator: false,
  created_at: ISO,
  updated_at: ISO,
};

export const itemFixture: Item = {
  id: UUID_A,
  category: 'movie',
  title: 'Dune: Part Two',
  subtitle: '2024 · Sci-Fi Adventure',
  description: null,
  image_url: null,
  source: 'tmdb',
  source_id: '693134',
  canonical_key: null,
  location_lat: null,
  location_lng: null,
  city: null,
  region: null,
  country: null,
  metadata: { runtime_minutes: 166 },
  created_by: null,
  created_at: ISO,
  updated_at: ISO,
};

export const ratingFixture: Rating = {
  id: UUID_A,
  user_id: UUID_B,
  item_id: UUID_C,
  rating_value: 4.5,
  review_text: 'Epic filmmaking.',
  visibility: 'friends',
  experienced_at: ISO,
  created_at: ISO,
  updated_at: ISO,
};

export const rankingFixture: Ranking = {
  id: UUID_A,
  user_id: UUID_B,
  title: "Jake's Top NYC Date Spots",
  slug: 'jakes-top-nyc-date-spots',
  description: null,
  category: 'restaurant',
  visibility: 'public',
  cover_image_url: null,
  is_featured_on_profile: true,
  featured_by_legible: false,
  source_ranking_id: null,
  source_ranking_title: null,
  created_at: ISO,
  updated_at: ISO,
};

export const rankingItemFixture: RankingItem = {
  id: UUID_A,
  ranking_id: UUID_B,
  item_id: UUID_C,
  position: 1,
  note: 'Iconic views.',
  created_at: ISO,
};

export const mediaAssetFixture: MediaAsset = {
  id: UUID_A,
  owner_id: UUID_B,
  storage_provider: 'supabase',
  bucket: 'media-originals-private',
  object_key: '11111111-1111-4111-8111-111111111111.jpg',
  original_filename: 'photo.jpg',
  mime_type: 'image/jpeg',
  byte_size: 2_048_000,
  width: 4032,
  height: 3024,
  blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH',
  dominant_color: '#C9583C',
  alt_text: null,
  moderation_status: 'approved',
  exif_stripped: true,
  created_at: ISO,
  deleted_at: null,
};

export const mediaAttachmentFixture: MediaAttachment = {
  id: UUID_A,
  media_asset_id: UUID_B,
  owner_id: UUID_C,
  target_type: 'rating',
  target_id: '44444444-4444-4444-8444-444444444444',
  role: 'gallery',
  sort_order: 0,
  created_at: ISO,
};

export const accoladeDefinitionFixture: AccoladeDefinition = {
  id: UUID_A,
  key: 'movie_critic_l1',
  name: 'Movie Critic',
  description: 'Rate 25 movies.',
  category: 'movie',
  level: 1,
  rule: { kind: 'rate_count', category: 'movie', threshold: 25 },
  icon_key: 'movie-critic',
  created_at: ISO,
};

export const createMediaUploadUrlRequestFixture: CreateMediaUploadUrlRequest = {
  filename: 'sunset.jpg',
  mimeType: 'image/jpeg',
  byteSize: 2_048_000,
  intendedTargetType: 'rating',
};

export const completeMediaUploadRequestFixture: CompleteMediaUploadRequest = {
  bucket: 'media-originals-private',
  objectKey: `${UUID_B}/${UUID_A}.jpg`,
  originalFilename: 'sunset.jpg',
  mimeType: 'image/jpeg',
  byteSize: 2_048_000,
  width: 4032,
  height: 3024,
  intendedVisibility: 'friends',
};

export const attachMediaRequestFixture: AttachMediaRequest = {
  mediaAssetId: UUID_A,
  targetType: 'rating',
  targetId: UUID_B,
  role: 'gallery',
  sortOrder: 0,
};

export const createRatingRequestFixture: CreateRatingRequest = {
  itemId: UUID_C,
  ratingValue: 4.5,
  reviewText: 'Epic filmmaking.',
  mediaAssetIds: [UUID_A],
  tagIds: [UUID_B],
  experiencedAt: ISO,
  visibility: 'friends',
};

export const updateRatingRequestFixture: UpdateRatingRequest = {
  ratingValue: 5.0,
  reviewText: 'Even better on rewatch.',
  visibility: 'public',
};

export const importExternalItemRequestFixture: ImportExternalItemRequest = {
  provider: 'tmdb',
  externalId: '693134',
  category: 'movie',
};

export const createCustomItemRequestFixture: CreateCustomItemRequest = {
  category: 'event',
  title: 'NYFF 2024 Opening Night',
  subtitle: 'Lincoln Center · Sep 2024',
  city: 'New York',
};

export const itemSearchResultFixture: ItemSearchResult = {
  id: UUID_A,
  category: 'movie',
  title: 'Dune: Part Two',
  subtitle: '2024 · Sci-Fi Adventure',
};

export const updateProfileRequestFixture: UpdateProfileRequest = {
  displayName: 'Jake M.',
  bio: 'NYC taste tracker.',
  avatarMediaAssetId: UUID_A,
  defaultVisibility: 'friends',
  username: 'jake_m',
};

export const publicProfileFixture: PublicProfile = {
  id: UUID_A,
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: false,
  counts: { friends: 12, following: 30, ratings: 48, lists: 5 },
};

export const suggestionResultFixture: SuggestionResult = {
  id: UUID_B,
  username: 'maya',
  displayName: 'Maya Chen',
  mutualCount: 3,
  reason: 'friends_of_friends',
};
