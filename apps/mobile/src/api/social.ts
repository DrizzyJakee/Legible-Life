// Social-graph API calls (the `social` edge function). Plain async functions;
// screens wrap them with TanStack Query.

import type { SuggestionResult } from '@legible/types';

import { apiFetch } from './client';

export interface FriendSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface FriendRequestSummary {
  friendshipId: string;
  requester: FriendSummary;
}

export function fetchFriends(token: string): Promise<FriendSummary[]> {
  return apiFetch<FriendSummary[]>(token, 'social/friends');
}

export function fetchIncomingRequests(token: string): Promise<FriendRequestSummary[]> {
  return apiFetch<FriendRequestSummary[]>(token, 'social/friends/requests');
}

export function fetchFollowing(token: string): Promise<FriendSummary[]> {
  return apiFetch<FriendSummary[]>(token, 'social/following');
}

export function fetchSuggestions(token: string): Promise<SuggestionResult[]> {
  return apiFetch<SuggestionResult[]>(token, 'social/suggestions');
}

export function fetchBlocked(token: string): Promise<FriendSummary[]> {
  return apiFetch<FriendSummary[]>(token, 'social/blocks');
}

export function fetchMuted(token: string): Promise<FriendSummary[]> {
  return apiFetch<FriendSummary[]>(token, 'social/mutes');
}

export function requestFriend(token: string, addresseeId: string): Promise<{ created: boolean }> {
  return apiFetch<{ created: boolean }>(token, 'social/friends/request', {
    method: 'POST',
    body: JSON.stringify({ addresseeId }),
  });
}

export function acceptFriend(token: string, friendshipId: string): Promise<unknown> {
  return apiFetch<unknown>(token, 'social/friends/accept', {
    method: 'POST',
    body: JSON.stringify({ friendshipId }),
  });
}

export function deleteFriendship(token: string, friendshipId: string): Promise<void> {
  return apiFetch<void>(token, `social/friends/${friendshipId}`, { method: 'DELETE' });
}

export function follow(token: string, userId: string): Promise<void> {
  return apiFetch<void>(token, `social/follows/${userId}`, { method: 'POST' });
}

export function unfollow(token: string, userId: string): Promise<void> {
  return apiFetch<void>(token, `social/follows/${userId}`, { method: 'DELETE' });
}

export function blockUser(token: string, userId: string): Promise<void> {
  return apiFetch<void>(token, `social/blocks/${userId}`, { method: 'POST' });
}

export function unblockUser(token: string, userId: string): Promise<void> {
  return apiFetch<void>(token, `social/blocks/${userId}`, { method: 'DELETE' });
}

export function muteUser(token: string, userId: string): Promise<void> {
  return apiFetch<void>(token, `social/mutes/${userId}`, { method: 'POST' });
}

export function unmuteUser(token: string, userId: string): Promise<void> {
  return apiFetch<void>(token, `social/mutes/${userId}`, { method: 'DELETE' });
}
