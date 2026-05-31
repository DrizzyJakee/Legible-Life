// Runtime ports for the `notifications` edge function (project L1–L4). Pure types
// so handlers.ts typechecks under `tsc -p functions/tsconfig.json` — no `any`, no
// Deno-only imports. The inbox read model + the push claim live in the 0032
// SECURITY DEFINER SQL functions; the gateway rpc-calls them and shapes the DTOs.

import type {
  NotificationPage,
  NotificationPreferences,
  RegisterPushTokenRequest,
  UpdateNotificationPreferencesRequest,
} from '@legible/types';

export interface AuthedUser {
  id: string;
}

export interface NotificationsDbGateway {
  /** A tab-filtered keyset page + the unread count (project L1/L2). */
  listNotifications(
    recipient: string,
    tab: string,
    cursor: string | null,
  ): Promise<NotificationPage>;
  /** Unread count for the bell badge (project L1). */
  unreadCount(recipient: string): Promise<number>;
  /** Mark one notification read; returns true when a row was affected. */
  markRead(recipient: string, id: string): Promise<boolean>;
  /** Mark every unread notification read; returns the affected count (project L1). */
  markAllRead(recipient: string): Promise<number>;
  /** The recipient's push preferences, defaulting all-on when no row (project L4). */
  getPreferences(recipient: string): Promise<NotificationPreferences>;
  /** Persist a subset of the push toggles (project L4). */
  updatePreferences(
    recipient: string,
    patch: UpdateNotificationPreferencesRequest,
  ): Promise<NotificationPreferences>;
  /** Upsert one device push token for the recipient (project L3). */
  registerPushToken(recipient: string, body: RegisterPushTokenRequest): Promise<void>;
}

export interface NotificationsContext {
  user: AuthedUser | null;
  db: NotificationsDbGateway;
}
