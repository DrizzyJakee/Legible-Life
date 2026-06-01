import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useContext } from 'react';
import { Pressable, Text, View } from 'react-native';

import { fetchUnreadCount } from '../api/notifications';
import { SessionContext } from '../auth/SessionProvider';
import { notificationsHref } from '../routes';
import { Icon } from '../ui';

/**
 * The unread-count badge (project L1). A separate component so the badge's
 * TanStack Query hook only mounts when there's a signed-in session — the
 * provider-less tab-shell render test never reaches it.
 */
function UnreadBadge({ token }: { token: string }): React.JSX.Element | null {
  const { data } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: () => fetchUnreadCount(token),
  });
  const count = data?.unreadCount ?? 0;
  if (count <= 0) return null;
  return (
    <View
      testID="bell-unread-badge"
      style={{
        position: 'absolute',
        top: 2,
        right: 2,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 4,
        borderRadius: 9,
        backgroundColor: tokens.color.accent,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: tokens.color.onAccent,
          fontSize: tokens.fontSize.xs,
          fontWeight: tokens.fontWeight.bold,
        }}
      >
        {count > 99 ? '99+' : String(count)}
      </Text>
    </View>
  );
}

/**
 * Notification bell pinned in the top-right header of every screen. Routes to the
 * inbox (`/notifications`) and shows the unread badge when signed in (project L1).
 * Reads SessionContext directly (null-safe) so it renders in the provider-less
 * tab-shell test; the badge query only mounts when a token exists.
 */
export function Bell({
  surface = true,
  marginRight = tokens.spacing.md,
}: {
  surface?: boolean;
  marginRight?: number;
} = {}) {
  const ctx = useContext(SessionContext);
  const token = ctx?.session?.access_token ?? null;
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Notifications"
      testID="header-bell"
      onPress={() => router.push(notificationsHref())}
      style={{
        width: 36,
        height: 36,
        borderRadius: tokens.radius.pill,
        backgroundColor: surface ? tokens.color.surface : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight,
      }}
    >
      <Icon name="bell" size={22} color={tokens.color.text} />
      {token ? <UnreadBadge token={token} /> : null}
    </Pressable>
  );
}
