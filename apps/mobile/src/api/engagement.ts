// Engagement API calls (the `engagement` edge function): comments, reactions
// (post likes + comment hearts), saves. Screens wrap these with TanStack Query
// optimistic mutations; the server is idempotent so retries/double-taps are safe.

import type { CommentTargetType, SaveTargetType } from '@legible/types';

import { apiFetch } from './client';

export interface CreateCommentResponse {
  id?: string;
  deduped?: boolean;
}

export function createComment(
  token: string,
  input: { targetType: CommentTargetType; targetId: string; body: string; clientToken?: string },
): Promise<CreateCommentResponse> {
  return apiFetch<CreateCommentResponse>(token, 'engagement/comments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteComment(token: string, id: string): Promise<void> {
  return apiFetch<void>(token, `engagement/comments/${id}`, { method: 'DELETE' });
}

export function likePost(token: string, activityEventId: string): Promise<{ created: boolean }> {
  return apiFetch<{ created: boolean }>(token, 'engagement/reactions', {
    method: 'POST',
    body: JSON.stringify({ targetType: 'activity_event', targetId: activityEventId }),
  });
}

export function unlikePost(token: string, activityEventId: string): Promise<void> {
  return apiFetch<void>(token, 'engagement/reactions', {
    method: 'DELETE',
    body: JSON.stringify({ targetType: 'activity_event', targetId: activityEventId }),
  });
}

export function reactToComment(token: string, commentId: string): Promise<{ created: boolean }> {
  return apiFetch<{ created: boolean }>(token, 'engagement/reactions', {
    method: 'POST',
    body: JSON.stringify({ targetType: 'comment', targetId: commentId }),
  });
}

export function unreactToComment(token: string, commentId: string): Promise<void> {
  return apiFetch<void>(token, 'engagement/reactions', {
    method: 'DELETE',
    body: JSON.stringify({ targetType: 'comment', targetId: commentId }),
  });
}

export function savePost(
  token: string,
  input: {
    targetType: SaveTargetType;
    targetId: string;
    sourceUserId?: string;
    sourceActivityId?: string;
    // Save-each-item from a list: the server derives the attribution from this.
    sourceRankingId?: string;
  },
): Promise<{ created: boolean }> {
  return apiFetch<{ created: boolean }>(token, 'engagement/saves', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function unsave(token: string, targetType: SaveTargetType, targetId: string): Promise<void> {
  return apiFetch<void>(token, 'engagement/saves', {
    method: 'DELETE',
    body: JSON.stringify({ targetType, targetId }),
  });
}
