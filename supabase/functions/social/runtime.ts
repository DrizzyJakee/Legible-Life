// Concrete Supabase-backed implementations of the social ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js); exercised by the manual
// `M-auth-e2e` / `M-block-mute-e2e` checks. The block edge-cleanup,
// race-collapse guard, and suggestion ranking live in the DB (migrations
// 0021/0022); this file just calls into them. Types are intentionally loose —
// the typechecked contract is in ./types.ts and ./handlers.ts.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { dispatchPushes } from '../notifications/runtime.ts';
import type { SuggestionResult } from '@legible/types';

import type {
  AuthedUser,
  FriendRequestSummary,
  FriendshipRow,
  ProfileSummary,
  SocialDbGateway,
} from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

export async function getUserFromRequest(
  req: Request,
  supabaseUrl: string,
  serviceKey: string,
): Promise<AuthedUser | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const client = createClient(supabaseUrl, serviceKey);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

function rowToFriendship(r: any): FriendshipRow {
  return { id: r.id, requesterId: r.requester_id, addresseeId: r.addressee_id, status: r.status };
}

function rowToSummary(r: any): ProfileSummary {
  return {
    id: r.id,
    username: r.username,
    displayName: r.display_name,
    avatarUrl: r.avatar_url ?? null,
  };
}

export function makeSocialDbGateway(client: SupabaseClient): SocialDbGateway {
  async function profilesByIds(ids: string[]): Promise<Map<string, any>> {
    const map = new Map<string, any>();
    if (ids.length === 0) return map;
    const { data } = await client
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', ids);
    for (const p of data ?? []) map.set(p.id, p);
    return map;
  }

  return {
    async upsertFriendRequest(requesterId, addresseeId): Promise<{ created: boolean }> {
      // Collapse crossed/duplicate requests: if any row exists for the unordered
      // pair, do nothing (the canonical-pair index would reject the insert too).
      const { data: existing } = await client
        .from('friendships')
        .select('id')
        .or(
          `and(requester_id.eq.${requesterId},addressee_id.eq.${addresseeId}),` +
            `and(requester_id.eq.${addresseeId},addressee_id.eq.${requesterId})`,
        )
        .maybeSingle();
      if (existing) return { created: false };
      const { error } = await client
        .from('friendships')
        .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' });
      if (error) return { created: false }; // e.g. a concurrent insert hit the guard
      // Phase 10: the friendships_notify trigger just created a `friend_request`
      // notification for the addressee — push it (project L3).
      await dispatchPushes(client, addresseeId);
      return { created: true };
    },

    async getFriendship(id): Promise<FriendshipRow | null> {
      const { data } = await client.from('friendships').select('*').eq('id', id).maybeSingle();
      return data ? rowToFriendship(data) : null;
    },

    async acceptFriendship(id): Promise<FriendshipRow | null> {
      const { data } = await client
        .from('friendships')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .maybeSingle();
      return data ? rowToFriendship(data) : null;
    },

    async deleteFriendship(id, userId): Promise<boolean> {
      const { data } = await client
        .from('friendships')
        .delete()
        .eq('id', id)
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
        .select('id');
      return Array.isArray(data) && data.length > 0;
    },

    async isFirstAcceptedFriendship(userId): Promise<boolean> {
      const { count } = await client
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'accepted')
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      return (count ?? 0) === 0;
    },

    async listFriends(userId): Promise<ProfileSummary[]> {
      const { data } = await client
        .from('friendships')
        .select('requester_id, addressee_id')
        .eq('status', 'accepted')
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      const ids = (data ?? []).map((f: any) =>
        f.requester_id === userId ? f.addressee_id : f.requester_id,
      );
      const map = await profilesByIds(ids);
      return ids.map((id: string) => rowToSummary(map.get(id))).filter(Boolean) as ProfileSummary[];
    },

    async listIncomingRequests(userId): Promise<FriendRequestSummary[]> {
      const { data } = await client
        .from('friendships')
        .select('id, requester_id')
        .eq('addressee_id', userId)
        .eq('status', 'pending');
      const rows = data ?? [];
      const map = await profilesByIds(rows.map((r: any) => r.requester_id));
      return rows
        .filter((r: any) => map.has(r.requester_id))
        .map((r: any) => ({
          friendshipId: r.id,
          requester: rowToSummary(map.get(r.requester_id)),
        }));
    },

    async follow(followerId, followingId): Promise<void> {
      await client
        .from('follows')
        .upsert(
          { follower_id: followerId, following_id: followingId },
          { onConflict: 'follower_id,following_id', ignoreDuplicates: true },
        );
    },

    async unfollow(followerId, followingId): Promise<void> {
      await client
        .from('follows')
        .delete()
        .eq('follower_id', followerId)
        .eq('following_id', followingId);
    },

    async listFollowing(userId): Promise<ProfileSummary[]> {
      const { data } = await client
        .from('follows')
        .select('following_id')
        .eq('follower_id', userId);
      const ids = (data ?? []).map((f: any) => f.following_id);
      const map = await profilesByIds(ids);
      return ids.map((id: string) => rowToSummary(map.get(id))).filter(Boolean) as ProfileSummary[];
    },

    async suggestions(viewerId, max): Promise<SuggestionResult[]> {
      const { data } = await client.rpc('friend_suggestions', { viewer: viewerId, max_n: max });
      const rows = (data ?? []) as Array<{ id: string; mutual_count: number; reason: string }>;
      const map = await profilesByIds(rows.map((r) => r.id));
      return rows
        .map((r) => {
          const p = map.get(r.id);
          if (!p) return null;
          return {
            id: r.id,
            username: p.username,
            displayName: p.display_name,
            ...(p.avatar_url ? { avatarUrl: p.avatar_url } : {}),
            mutualCount: r.mutual_count,
            reason: r.reason,
          } as SuggestionResult;
        })
        .filter(Boolean) as SuggestionResult[];
    },

    async block(blockerId, blockedId): Promise<void> {
      await client
        .from('blocks')
        .upsert(
          { blocker_id: blockerId, blocked_id: blockedId },
          { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true },
        );
    },

    async unblock(blockerId, blockedId): Promise<void> {
      await client.from('blocks').delete().eq('blocker_id', blockerId).eq('blocked_id', blockedId);
    },

    async mute(muterId, mutedId): Promise<void> {
      await client
        .from('mutes')
        .upsert(
          { muter_id: muterId, muted_id: mutedId },
          { onConflict: 'muter_id,muted_id', ignoreDuplicates: true },
        );
    },

    async unmute(muterId, mutedId): Promise<void> {
      await client.from('mutes').delete().eq('muter_id', muterId).eq('muted_id', mutedId);
    },

    async listBlocked(blockerId): Promise<ProfileSummary[]> {
      const { data } = await client.from('blocks').select('blocked_id').eq('blocker_id', blockerId);
      const ids = (data ?? []).map((r: any) => r.blocked_id);
      const map = await profilesByIds(ids);
      return ids.filter((id: string) => map.has(id)).map((id: string) => rowToSummary(map.get(id)));
    },

    async listMuted(muterId): Promise<ProfileSummary[]> {
      const { data } = await client.from('mutes').select('muted_id').eq('muter_id', muterId);
      const ids = (data ?? []).map((r: any) => r.muted_id);
      const map = await profilesByIds(ids);
      return ids.filter((id: string) => map.has(id)).map((id: string) => rowToSummary(map.get(id)));
    },
  };
}
