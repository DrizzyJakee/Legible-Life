// `profiles` edge-function handler logic. Pure with respect to the runtime: it
// uses the shared @legible packages + the ports in ./types and returns Web
// `Response` objects. Typechecked by `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P4u) — no `any`, no Deno-only imports.

import { emitProfileCompleted, emitProfileViewed } from '@legible/analytics';
import type { FeedItem } from '@legible/types';
import {
  decodeCursor,
  encodeCursor,
  UpdateProfileRequestSchema,
  UpdateTasteTagsRequestSchema,
  UpdateTop5RequestSchema,
  UsernameSchema,
} from '@legible/validators';

import type { ProfileUpsertFields, ProfilesContext } from './types.ts';

/** Profile Activity tab page size (the opaque keyset cursor advances by (created_at, id)). */
export const PROFILE_ACTIVITY_PAGE_SIZE = 20;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

/** GET /me — the caller's own profile. */
export async function handleGetMe(ctx: ProfilesContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const profile = await ctx.db.getProfile(user.id);
  if (!profile) return fail(404, 'Profile not set up yet.');
  return json(profile, 200);
}

/**
 * PATCH /me/profile — create (first completion) or update the caller's profile.
 * Username format is validated by `UpdateProfileRequestSchema`; uniqueness is
 * checked here (409). The avatar attaches through the Phase-2 media pipeline
 * (ownership-checked). `profile_completed` (O2) fires once, on first creation.
 */
export async function handlePatchProfile(ctx: ProfilesContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = UpdateProfileRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid profile update.');
  const input = parsed.data;

  const existed = await ctx.db.profileExists(user.id);
  // signup-identity: only the @handle is required to create a profile. The display
  // name is optional and defaults to the username (resolved below).
  if (!existed && input.username === undefined) {
    return fail(400, 'A username is required to create your profile.');
  }

  if (input.username !== undefined) {
    const taken = await ctx.db.usernameTaken(input.username, user.id);
    if (taken) return fail(409, 'That username is taken.');
  }

  if (input.avatarMediaAssetId !== undefined) {
    if (input.avatarMediaAssetId === null) {
      await ctx.db.clearAvatar(user.id);
    } else {
      const owner = await ctx.db.assetOwner(input.avatarMediaAssetId);
      if (owner !== user.id) return fail(403, 'You do not own that image.');
      await ctx.db.attachAvatar(user.id, input.avatarMediaAssetId);
    }
  }

  // Display name is optional: on create, default it to the @handle when omitted or
  // blank (whitespace-only → handle). On update, only change it when provided.
  const trimmedDisplay = input.displayName?.trim() ?? '';
  const resolvedDisplayName =
    trimmedDisplay.length > 0 ? trimmedDisplay : !existed ? input.username : undefined;

  const fields: ProfileUpsertFields = {
    ...(resolvedDisplayName !== undefined ? { displayName: resolvedDisplayName } : {}),
    ...(input.bio !== undefined ? { bio: input.bio } : {}),
    ...(input.defaultVisibility !== undefined
      ? { defaultVisibility: input.defaultVisibility }
      : {}),
    ...(input.username !== undefined ? { username: input.username } : {}),
  };
  const profile = await ctx.db.upsertProfile(user.id, fields);

  if (!existed) {
    emitProfileCompleted(ctx.analytics, { hasAvatar: input.avatarMediaAssetId != null });
  }
  return json(profile, existed ? 200 : 201);
}

/**
 * GET /me/username-available?u=<handle> — inline handle availability for the one-time
 * profile-setup step (signup-identity SI3). Reuses `usernameTaken` (which excludes the
 * caller's own handle) and validates format with `UsernameSchema`. Deliberately does
 * **not** emit `profile_viewed` (this is called on every keystroke).
 */
export async function handleCheckUsername(ctx: ProfilesContext, url: URL): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const handle = url.searchParams.get('u') ?? '';
  const parsed = UsernameSchema.safeParse(handle);
  if (!parsed.success) return json({ available: false, valid: false }, 200);
  const taken = await ctx.db.usernameTaken(parsed.data, user.id);
  return json({ available: !taken, valid: true }, 200);
}

/**
 * GET /profiles/:username — the full profile-identity read (Phase 8 J1/B5).
 * Visibility-scoped to the caller server-side; emits `profile_viewed` (O3) with
 * only `{ isOwnProfile }` (no PII).
 */
export async function handleGetProfileByUsername(
  ctx: ProfilesContext,
  username: string,
): Promise<Response> {
  if (!ctx.user) return fail(401, 'Authentication required.');
  const view = await ctx.db.getProfileView(ctx.user.id, username);
  if (!view) return fail(404, 'Profile not found.');
  emitProfileViewed(ctx.analytics, { isOwnProfile: view.isOwnProfile });
  return json(view, 200);
}

/** GET /profiles/:username/activity — viewer-scoped activity page (Phase 8 J1/B5). */
export async function handleGetProfileActivity(
  ctx: ProfilesContext,
  username: string,
  url: URL,
): Promise<Response> {
  if (!ctx.user) return fail(401, 'Authentication required.');

  let beforeCreatedAt: string | null = null;
  let beforeId: string | null = null;
  const cursorRaw = url.searchParams.get('cursor');
  if (cursorRaw) {
    const cursor = decodeCursor(cursorRaw);
    if (!cursor) return fail(400, 'Invalid cursor.');
    beforeCreatedAt = cursor.createdAt;
    beforeId = cursor.id;
  }

  const items = await ctx.db.getProfileActivity(
    ctx.user.id,
    username,
    PROFILE_ACTIVITY_PAGE_SIZE,
    beforeCreatedAt,
    beforeId,
  );
  if (items === null) return fail(404, 'Profile not found.');

  let nextCursor: string | null = null;
  if (items.length === PROFILE_ACTIVITY_PAGE_SIZE) {
    const last: FeedItem | undefined = items[items.length - 1];
    if (last) nextCursor = encodeCursor({ createdAt: last.createdAt, id: last.id });
  }
  return json({ items, nextCursor }, 200);
}

/** PATCH /me/top5 — owner sets/replaces the curated Top 5 for a surface (Phase 8 J2). */
export async function handlePatchTop5(ctx: ProfilesContext, req: Request): Promise<Response> {
  if (!ctx.user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = UpdateTop5RequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid Top 5 update.');
  try {
    await ctx.db.setTop5(ctx.user.id, parsed.data.surface, parsed.data.itemIds);
  } catch {
    return fail(400, 'Top 5 items must exist and match the surface category.');
  }
  return json({ ok: true }, 200);
}

/** PATCH /me/taste-tags — owner sets/replaces their taste tags (Phase 8 J3). */
export async function handlePatchTasteTags(ctx: ProfilesContext, req: Request): Promise<Response> {
  if (!ctx.user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = UpdateTasteTagsRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid taste tags.');
  await ctx.db.setTasteTags(ctx.user.id, parsed.data.tags);
  return json({ ok: true, tags: parsed.data.tags }, 200);
}
