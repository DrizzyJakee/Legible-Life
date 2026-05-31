// Concrete Supabase-backed implementations of the notifications ports + the
// shared best-effort push dispatcher. EXCLUDED from `tsc -p functions/tsconfig.json`
// (Deno + supabase-js runtime only); exercised by `M-notifications-e2e` /
// `M-push-device` + `test:functions-boot`. Types are loose here — the typechecked
// contract is in ./types.ts and ./handlers.ts. The inbox read model + the push
// claim are the 0032 SECURITY DEFINER SQL functions; this rpc-calls them and
// shapes the DTOs (the accolades.runtime "SQL rows -> DTO" pattern).

import { createClient } from 'npm:@supabase/supabase-js@2';

import type {
  NotificationItem,
  NotificationPage,
  NotificationPreferences,
  PushableNotification,
  RegisterPushTokenRequest,
  UpdateNotificationPreferencesRequest,
} from '@legible/types';
import { buildExpoPushMessages, decodeCursor, encodeCursor } from '@legible/validators';

import type { AuthedUser, NotificationsDbGateway } from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

const PAGE_LIMIT = 30;
const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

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

const DEFAULT_PREFS: NotificationPreferences = {
  pushComments: true,
  pushFriendRequests: true,
  pushAccolades: true,
};

export function makeNotificationsDbGateway(client: SupabaseClient): NotificationsDbGateway {
  async function hydrateActors(rows: any[]): Promise<Map<string, any>> {
    const ids = Array.from(new Set(rows.map((r) => r.actor_id).filter(Boolean)));
    if (ids.length === 0) return new Map();
    const { data } = await client
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', ids);
    return new Map(((data ?? []) as any[]).map((p) => [p.id, p]));
  }

  return {
    async listNotifications(
      recipient: string,
      tab: string,
      cursor: string | null,
    ): Promise<NotificationPage> {
      const keyset = cursor ? decodeCursor(cursor) : null;
      const { data: rows, error } = await client.rpc('notifications_list', {
        p_recipient: recipient,
        p_tab: tab,
        p_cursor_created: keyset?.createdAt ?? null,
        p_cursor_id: keyset?.id ?? null,
        p_limit: PAGE_LIMIT,
      });
      if (error) throw error;
      const list = (rows ?? []) as any[];
      const actors = await hydrateActors(list);
      const items: NotificationItem[] = list.map((r) => {
        const actor = r.actor_id ? actors.get(r.actor_id) : null;
        return {
          id: r.id,
          category: r.category,
          type: r.type,
          actor: actor
            ? {
                id: actor.id,
                username: actor.username,
                displayName: actor.display_name,
                ...(actor.avatar_url ? { avatarUrl: actor.avatar_url } : {}),
              }
            : null,
          targetType: r.target_type ?? null,
          targetId: r.target_id ?? null,
          metadata: r.metadata ?? {},
          readAt: r.read_at ?? null,
          createdAt: r.created_at,
        };
      });
      const last = list[list.length - 1];
      const nextCursor =
        list.length === PAGE_LIMIT && last
          ? encodeCursor({ createdAt: last.created_at, id: last.id })
          : null;
      const { data: count } = await client.rpc('notifications_unread_count', {
        p_recipient: recipient,
      });
      return { items, nextCursor, unreadCount: Number(count ?? 0) };
    },

    async unreadCount(recipient: string): Promise<number> {
      const { data, error } = await client.rpc('notifications_unread_count', {
        p_recipient: recipient,
      });
      if (error) throw error;
      return Number(data ?? 0);
    },

    async markRead(recipient: string, id: string): Promise<boolean> {
      const { data, error } = await client.rpc('mark_notifications_read', {
        p_recipient: recipient,
        p_ids: [id],
      });
      if (error) throw error;
      return Number(data ?? 0) > 0;
    },

    async markAllRead(recipient: string): Promise<number> {
      const { data, error } = await client.rpc('mark_all_notifications_read', {
        p_recipient: recipient,
      });
      if (error) throw error;
      return Number(data ?? 0);
    },

    async getPreferences(recipient: string): Promise<NotificationPreferences> {
      const { data } = await client
        .from('notification_preferences')
        .select('push_comments, push_friend_requests, push_accolades')
        .eq('user_id', recipient)
        .maybeSingle();
      if (!data) return { ...DEFAULT_PREFS };
      const row = data as any;
      return {
        pushComments: row.push_comments,
        pushFriendRequests: row.push_friend_requests,
        pushAccolades: row.push_accolades,
      };
    },

    async updatePreferences(
      recipient: string,
      patch: UpdateNotificationPreferencesRequest,
    ): Promise<NotificationPreferences> {
      const current = await this.getPreferences(recipient);
      const next: NotificationPreferences = {
        pushComments: patch.pushComments ?? current.pushComments,
        pushFriendRequests: patch.pushFriendRequests ?? current.pushFriendRequests,
        pushAccolades: patch.pushAccolades ?? current.pushAccolades,
      };
      const { error } = await client.from('notification_preferences').upsert(
        {
          user_id: recipient,
          push_comments: next.pushComments,
          push_friend_requests: next.pushFriendRequests,
          push_accolades: next.pushAccolades,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
      if (error) throw error;
      return next;
    },

    async registerPushToken(recipient: string, body: RegisterPushTokenRequest): Promise<void> {
      const { error } = await client.from('device_push_tokens').upsert(
        {
          user_id: recipient,
          token: body.token,
          platform: body.platform,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,token' },
      );
      if (error) throw error;
    },
  };
}

/**
 * Best-effort push delivery for a recipient (project L3). Claims the recipient's
 * pending push-eligible notifications (the 0032 SQL gate enforces the eligible
 * type set + per-category preference + at-most-once `pushed_at`), builds Expo
 * messages with the pure validator helper, and POSTs them. NEVER throws — a push
 * failure must not fail the caller's primary write (the Phase 9 recalc-hook
 * convention). Called by the runtimes that originate a push-eligible event.
 */
export async function dispatchPushes(client: SupabaseClient, recipient: string): Promise<void> {
  try {
    if (!recipient) return;
    const { data: rows, error } = await client.rpc('claim_notification_pushes', {
      p_recipient: recipient,
    });
    if (error || !rows || (rows as any[]).length === 0) return;
    const claimed = rows as any[];
    const byId = new Map<string, PushableNotification>();
    const tokens = new Set<string>();
    for (const r of claimed) {
      tokens.add(r.token);
      if (!byId.has(r.notification_id)) {
        byId.set(r.notification_id, {
          type: r.type,
          actorName: r.actor_name ?? null,
          targetType: r.target_type ?? null,
          targetId: r.target_id ?? null,
          metadata: r.metadata ?? {},
        });
      }
    }
    const messages = buildExpoPushMessages(Array.from(byId.values()), Array.from(tokens));
    if (messages.length === 0) return;
    await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch (err) {
    console.error('dispatchPushes failed (non-fatal):', err);
  }
}
