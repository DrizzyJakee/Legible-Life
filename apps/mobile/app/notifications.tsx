// Notifications inbox (project L1/L2). The six locked tabs — All / Likes /
// Comments / Follows / Lists / Accolades — filter the recipient's notifications;
// opening the inbox marks the visible items read so the bell badge clears.

import type { NotificationItem, NotificationTab } from '@legible/types';
import { NOTIFICATION_TAB_VALUES } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { fetchNotifications, markNotificationRead } from '../src/api/notifications';
import { useSession } from '../src/auth/useSession';
import { Avatar, Card, Chip, Icon, type IconName } from '../src/ui';

const TAB_LABELS: Record<NotificationTab, string> = {
  all: 'All',
  likes: 'Likes',
  comments: 'Comments',
  follows: 'Follows',
  lists: 'Lists',
  accolades: 'Accolades',
};

function notificationLabel(n: NotificationItem): string {
  const actor = n.actor?.displayName ?? 'Someone';
  switch (n.type) {
    case 'like':
      return `${actor} liked your ${n.targetType === 'ranking' ? 'list' : 'post'}`;
    case 'comment':
      return `${actor} commented on your ${n.targetType === 'ranking' ? 'list' : 'post'}`;
    case 'follow':
      return `${actor} followed you`;
    case 'friend_request':
      return `${actor} sent you a friend request`;
    case 'friend_accept':
      return `${actor} accepted your friend request`;
    case 'list_remix':
      return `${actor} made their version of your list`;
    case 'accolade_earned': {
      const name = typeof n.metadata.name === 'string' ? n.metadata.name : 'a new accolade';
      return `You earned ${name}`;
    }
    default:
      return 'New notification';
  }
}

function categoryIcon(category: NotificationItem['category']): IconName {
  switch (category) {
    case 'likes':
      return 'heart-filled';
    case 'comments':
      return 'comment';
    case 'follows':
      return 'person-add';
    case 'lists':
      return 'lists';
    case 'accolades':
      return 'star-filled';
    default:
      return 'bell';
  }
}

function categoryColor(category: NotificationItem['category']): string {
  switch (category) {
    case 'likes':
      return tokens.color.notifDot.like;
    case 'comments':
      return tokens.color.notifDot.comment;
    case 'follows':
      return tokens.color.notifDot.follow;
    case 'lists':
      return tokens.color.notifDot.list;
    case 'accolades':
      return tokens.color.notifDot.accolade;
    default:
      return tokens.color.accent;
  }
}

function isToday(value: string): boolean {
  const d = new Date(value);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function relativeTime(value: string): string {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(1, Math.round(diff / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

function NotificationRow({ item }: { item: NotificationItem }): React.JSX.Element {
  const color = categoryColor(item.category);
  return (
    <Card
      testID={`notif-row-${item.id}`}
      style={{
        backgroundColor: item.readAt === null ? tokens.color.surface : tokens.color.surfaceMuted,
        padding: tokens.spacing.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
        <View>
          <Avatar
            url={item.actor?.avatarUrl}
            name={item.actor?.displayName ?? notificationLabel(item)}
            size={44}
          />
          <View
            style={{
              position: 'absolute',
              right: -2,
              bottom: -2,
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: color,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 2,
              borderColor: tokens.color.surface,
            }}
          >
            <Icon name={categoryIcon(item.category)} size={11} color={tokens.color.onAccent} />
          </View>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.medium,
              fontSize: tokens.fontSize.sm,
              lineHeight: 19,
            }}
          >
            {notificationLabel(item)}
          </Text>
          <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs }}>
            {relativeTime(item.createdAt)}
          </Text>
        </View>
        {item.readAt === null ? (
          <View
            testID={`notif-unread-${item.id}`}
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: color,
            }}
          />
        ) : null}
      </View>
    </Card>
  );
}

function NotificationGroup({
  title,
  items,
}: {
  title: string;
  items: NotificationItem[];
}): React.JSX.Element | null {
  if (items.length === 0) return null;
  return (
    <View style={{ gap: tokens.spacing.sm }}>
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontWeight: tokens.fontWeight.bold,
          fontSize: tokens.fontSize.md,
        }}
      >
        {title}
      </Text>
      {items.map((n) => (
        <NotificationRow key={n.id} item={n} />
      ))}
    </View>
  );
}

export default function NotificationsScreen(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<NotificationTab>('all');
  const markedRef = useRef<Set<string>>(new Set());

  const query = useQuery({
    queryKey: ['notifications', tab],
    enabled: Boolean(session),
    queryFn: () => fetchNotifications(token, tab),
  });
  const items = query.data?.items ?? [];
  const today = items.filter((i) => isToday(i.createdAt));
  const earlier = items.filter((i) => !isToday(i.createdAt));

  // Mark the visible items read on open (project L1); clear the bell badge.
  useEffect(() => {
    const items = query.data?.items ?? [];
    const unread = items.filter((i) => i.readAt === null && !markedRef.current.has(i.id));
    if (unread.length === 0) return;
    unread.forEach((i) => markedRef.current.add(i.id));
    Promise.all(unread.map((i) => markNotificationRead(token, i.id)))
      .then(() => queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }))
      .catch(() => undefined);
  }, [query.data, token, queryClient]);

  return (
    <View style={{ flex: 1, backgroundColor: tokens.color.background }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ padding: tokens.spacing.md, gap: tokens.spacing.sm }}
        style={{ flexGrow: 0 }}
      >
        {NOTIFICATION_TAB_VALUES.map((t) => (
          <Chip
            testID={`notif-tab-${t}`}
            key={t}
            label={TAB_LABELS[t]}
            selected={tab === t}
            onPress={() => setTab(t)}
          />
        ))}
      </ScrollView>

      {query.isLoading ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={tokens.color.accent} />
        </View>
      ) : items.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text testID="notif-empty" style={{ color: tokens.color.textMuted }}>
            Nothing here yet.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: tokens.spacing.md, gap: tokens.spacing.lg }}>
          <NotificationGroup title="Today" items={today} />
          <NotificationGroup title="Earlier" items={earlier} />
        </ScrollView>
      )}
    </View>
  );
}
