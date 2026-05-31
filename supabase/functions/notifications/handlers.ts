// `notifications` edge-function handler logic. Pure with respect to the runtime:
// shared @legible packages + the ports in ./types, returning Web `Response`.
// Typechecked by `tsc -p functions/tsconfig.json` (ACCEPTANCE P10e) — no `any`.
//
// GET   /notifications?tab=&cursor=   -> NotificationPage (project L1/L2)
// GET   /notifications/unread-count   -> { unreadCount }
// PATCH /notifications/:id/read       -> { read: true }
// PATCH /notifications/read-all       -> { marked: n }
// GET   /notifications/preferences    -> NotificationPreferences (project L4)
// PATCH /notifications/preferences    -> NotificationPreferences
// PUT   /notifications/push-token     -> { registered: true } (project L3)

import { NOTIFICATION_TAB_VALUES } from '@legible/types';
import {
  RegisterPushTokenRequestSchema,
  UpdateNotificationPreferencesRequestSchema,
} from '@legible/validators';

import type { NotificationsContext } from './types.ts';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

function isTab(value: string): boolean {
  return (NOTIFICATION_TAB_VALUES as readonly string[]).includes(value);
}

/** GET /notifications?tab=&cursor= — a page of the inbox + unread count. */
export async function handleListNotifications(
  ctx: NotificationsContext,
  tabParam: string | null,
  cursor: string | null,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const tab = tabParam && isTab(tabParam) ? tabParam : 'all';
  const page = await ctx.db.listNotifications(user.id, tab, cursor);
  return json(page);
}

/** GET /notifications/unread-count — the bell badge count. */
export async function handleUnreadCount(ctx: NotificationsContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const unreadCount = await ctx.db.unreadCount(user.id);
  return json({ unreadCount });
}

/** PATCH /notifications/:id/read — mark one row read. */
export async function handleMarkRead(ctx: NotificationsContext, id: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const ok = await ctx.db.markRead(user.id, id);
  return json({ read: ok });
}

/** PATCH /notifications/read-all — mark every unread row read. */
export async function handleMarkAllRead(ctx: NotificationsContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const marked = await ctx.db.markAllRead(user.id);
  return json({ marked });
}

/** GET /notifications/preferences — the recipient's push toggles. */
export async function handleGetPreferences(ctx: NotificationsContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const prefs = await ctx.db.getPreferences(user.id);
  return json(prefs);
}

/** PATCH /notifications/preferences — persist a subset of the toggles. */
export async function handleUpdatePreferences(
  ctx: NotificationsContext,
  req: Request,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = UpdateNotificationPreferencesRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid preferences payload.');
  // Conditional-spread so no key is ever explicitly `undefined`
  // (exactOptionalPropertyTypes rejects Zod's `| undefined` optionals).
  const d = parsed.data;
  const patch = {
    ...(d.pushComments !== undefined ? { pushComments: d.pushComments } : {}),
    ...(d.pushFriendRequests !== undefined ? { pushFriendRequests: d.pushFriendRequests } : {}),
    ...(d.pushAccolades !== undefined ? { pushAccolades: d.pushAccolades } : {}),
  };
  const prefs = await ctx.db.updatePreferences(user.id, patch);
  return json(prefs);
}

/** PUT /notifications/push-token — register this device's Expo push token. */
export async function handleRegisterPushToken(
  ctx: NotificationsContext,
  req: Request,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = RegisterPushTokenRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid push-token payload.');
  await ctx.db.registerPushToken(user.id, parsed.data);
  return json({ registered: true });
}
