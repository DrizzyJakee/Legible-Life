import { SUGGESTION_REASON_VALUES } from '@legible/types';
import { z } from 'zod';

/** `POST /friends/request` body (§18). */
export const FriendRequestInputSchema = z.object({
  addresseeId: z.string().uuid(),
});

/** `POST /friends/accept` body (§18). */
export const AcceptFriendInputSchema = z.object({
  friendshipId: z.string().uuid(),
});

/** `POST/DELETE /follows/:userId` body (§18). */
export const FollowInputSchema = z.object({
  userId: z.string().uuid(),
});

/** `POST/DELETE /blocks/:userId` body. */
export const BlockInputSchema = z.object({
  userId: z.string().uuid(),
});

/** `POST/DELETE /mutes/:userId` body. */
export const MuteInputSchema = z.object({
  userId: z.string().uuid(),
});

/** Suggestion reason allowlist (project C3). */
export const SuggestionReasonSchema = z.enum(SUGGESTION_REASON_VALUES);

/** One `GET /social/suggestions` candidate. */
export const SuggestionResultSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().optional(),
  mutualCount: z.number().int().nonnegative(),
  reason: SuggestionReasonSchema,
});
