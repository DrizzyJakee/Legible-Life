// Notifications API calls (the `notifications` edge function, project L1–L4).
// Plain async functions; screens wrap them with TanStack Query.

import type {
  NotificationPage,
  NotificationPreferences,
  NotificationTab,
  RegisterPushTokenRequest,
  UpdateNotificationPreferencesRequest,
} from '@legible/types';

import { apiFetch } from './client';

/** GET /notifications?tab=&cursor= — a page of the inbox + unread count. */
export function fetchNotifications(
  token: string,
  tab: NotificationTab,
  cursor?: string | null,
): Promise<NotificationPage> {
  const params = new URLSearchParams({ tab });
  if (cursor) params.set('cursor', cursor);
  return apiFetch<NotificationPage>(token, `notifications?${params.toString()}`);
}

/** GET /notifications/unread-count — the bell badge count. */
export function fetchUnreadCount(token: string): Promise<{ unreadCount: number }> {
  return apiFetch<{ unreadCount: number }>(token, 'notifications/unread-count');
}

/** PATCH /notifications/:id/read — mark one row read. */
export function markNotificationRead(token: string, id: string): Promise<{ read: boolean }> {
  return apiFetch<{ read: boolean }>(token, `notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  });
}

/** PATCH /notifications/read-all — mark every unread row read. */
export function markAllNotificationsRead(token: string): Promise<{ marked: number }> {
  return apiFetch<{ marked: number }>(token, 'notifications/read-all', { method: 'PATCH' });
}

/** GET /notifications/preferences — the recipient's push toggles. */
export function fetchNotificationPreferences(token: string): Promise<NotificationPreferences> {
  return apiFetch<NotificationPreferences>(token, 'notifications/preferences');
}

/** PATCH /notifications/preferences — persist a subset of the toggles. */
export function updateNotificationPreferences(
  token: string,
  patch: UpdateNotificationPreferencesRequest,
): Promise<NotificationPreferences> {
  return apiFetch<NotificationPreferences>(token, 'notifications/preferences', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

/** PUT /notifications/push-token — register this device's Expo push token. */
export function registerPushToken(
  token: string,
  body: RegisterPushTokenRequest,
): Promise<{ registered: boolean }> {
  return apiFetch<{ registered: boolean }>(token, 'notifications/push-token', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}
