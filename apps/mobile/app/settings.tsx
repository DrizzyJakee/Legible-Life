// Settings — push notification preferences (project L4). The three push
// categories (comments / friend requests / accolades) toggle and persist
// server-side; the inbox always shows every category, these gate push only.

import type { NotificationPreferences } from '@legible/types';
import { tokens } from '@legible/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
} from '../src/api/notifications';
import { useSession } from '../src/auth/useSession';
import { Card, Icon, Toggle } from '../src/ui';

const PREF_ROWS: { key: keyof NotificationPreferences; testID: string; label: string }[] = [
  { key: 'pushComments', testID: 'pref-comments', label: 'Comments on your posts' },
  { key: 'pushFriendRequests', testID: 'pref-friend-requests', label: 'Friend requests' },
  { key: 'pushAccolades', testID: 'pref-accolades', label: 'Accolades earned' },
];

export default function SettingsScreen(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const queryClient = useQueryClient();

  const prefsQuery = useQuery({
    queryKey: ['notification-preferences'],
    enabled: Boolean(session),
    queryFn: () => fetchNotificationPreferences(token),
  });

  const mutation = useMutation({
    mutationFn: (patch: Partial<NotificationPreferences>) =>
      updateNotificationPreferences(token, patch),
    onSuccess: (next) => {
      queryClient.setQueryData(['notification-preferences'], next);
    },
  });

  if (prefsQuery.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }

  const prefs = prefsQuery.data;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tokens.color.background }}
      contentContainerStyle={{ padding: tokens.spacing.md, gap: tokens.spacing.md }}
    >
      <Text
        testID="settings-push-title"
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.xxl,
          fontWeight: tokens.fontWeight.bold,
        }}
      >
        Settings
      </Text>

      {prefs ? (
        <Card style={{ gap: tokens.spacing.md }}>
          <Text
            style={{
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.semibold,
              fontSize: tokens.fontSize.sm,
              textTransform: 'uppercase',
            }}
          >
            Notifications
          </Text>
          {PREF_ROWS.map((row) => (
            <View
              key={row.key}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: tokens.spacing.md,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: tokens.spacing.sm,
                  flex: 1,
                }}
              >
                <Icon name="bell" size={18} color={tokens.color.textMuted} />
                <Text style={{ color: tokens.color.text, flex: 1 }}>{row.label}</Text>
              </View>
              <Toggle
                testID={row.testID}
                value={prefs[row.key]}
                onValueChange={(value) => mutation.mutate({ [row.key]: value })}
              />
            </View>
          ))}
        </Card>
      ) : (
        <Text testID="settings-error" style={{ color: tokens.color.textMuted }}>
          Preferences unavailable.
        </Text>
      )}
    </ScrollView>
  );
}
