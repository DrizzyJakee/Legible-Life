// Profile API calls (the `profiles` edge function). Plain async functions;
// screens wrap them with TanStack Query mutations/queries.

import type {
  FeedPage,
  Profile,
  ProfileView,
  PublicProfile,
  UpdateProfileRequest,
  UpdateTasteTagsRequest,
  UpdateTop5Request,
} from '@legible/types';

import { apiFetch } from './client';

export function fetchMe(token: string): Promise<Profile> {
  return apiFetch<Profile>(token, 'profiles/me');
}

export function updateProfile(token: string, body: UpdateProfileRequest): Promise<Profile> {
  return apiFetch<Profile>(token, 'profiles/me/profile', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

/** GET /me/username-available?u= — inline @handle availability (signup-identity SI3). */
export function checkUsernameAvailable(
  token: string,
  handle: string,
): Promise<{ available: boolean; valid: boolean }> {
  return apiFetch<{ available: boolean; valid: boolean }>(
    token,
    `profiles/me/username-available?u=${encodeURIComponent(handle)}`,
  );
}

export function fetchPublicProfile(token: string, username: string): Promise<PublicProfile> {
  return apiFetch<PublicProfile>(token, `profiles/${encodeURIComponent(username)}`);
}

/** GET /profiles/:username — the full profile-identity read (Phase 8 J1/B5). */
export function fetchProfileView(token: string, username: string): Promise<ProfileView> {
  return apiFetch<ProfileView>(token, `profiles/${encodeURIComponent(username)}`);
}

/** GET /profiles/:username/activity — the lazy, paginated Activity tab (Phase 8). */
export function fetchProfileActivity(
  token: string,
  username: string,
  cursor?: string,
): Promise<FeedPage> {
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  return apiFetch<FeedPage>(token, `profiles/${encodeURIComponent(username)}/activity${qs}`);
}

/** PATCH /me/top5 — owner sets/replaces the curated Top 5 for a surface (Phase 8 J2). */
export function updateTop5(token: string, body: UpdateTop5Request): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(token, 'profiles/me/top5', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

/** PATCH /me/taste-tags — owner sets/replaces their taste tags (Phase 8 J3). */
export function updateTasteTags(
  token: string,
  body: UpdateTasteTagsRequest,
): Promise<{ ok: boolean; tags: string[] }> {
  return apiFetch<{ ok: boolean; tags: string[] }>(token, 'profiles/me/taste-tags', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}
