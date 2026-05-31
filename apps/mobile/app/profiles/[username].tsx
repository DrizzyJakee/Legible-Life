// Another user's profile (project B5 / J1–J5). The full identity surface via
// `ProfileIdentity` (read-only — `isOwner` comes from the server's
// `isOwnProfile`), plus the Follow / Add-Friend actions in the header slot.
// Upgraded from the Phase-6 minimal header+counts stub.

import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { fetchProfileView } from '../../src/api/profile';
import { follow, requestFriend } from '../../src/api/social';
import { useSession } from '../../src/auth/useSession';
import { ProfileIdentity } from '../../src/components/ProfileIdentity';
import { Button } from '../../src/ui';

export default function PublicProfileScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ username: string }>();
  const username = String(params.username ?? '');
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const [followed, setFollowed] = useState(false);
  const [requested, setRequested] = useState(false);

  const view = useQuery({
    queryKey: ['profile-view', username],
    enabled: Boolean(session) && username.length > 0,
    queryFn: () => fetchProfileView(token, username),
  });

  if (view.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }

  const v = view.data;
  if (!v) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <Text
          testID="profile-missing"
          style={{ color: tokens.color.textMuted, textAlign: 'center' }}
        >
          Profile not found.
        </Text>
      </View>
    );
  }

  const headerExtra = v.isOwnProfile ? null : (
    <View style={{ flexDirection: 'row', gap: tokens.spacing.sm }}>
      <View style={{ flex: 1 }}>
        <Button
          testID="profile-add-friend"
          label={requested ? 'Requested' : 'Add Friend'}
          onPress={() => {
            setRequested(true);
            void requestFriend(token, v.id).catch(() => setRequested(false));
          }}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Button
          testID="profile-follow"
          label={followed ? 'Following' : 'Follow'}
          variant="secondary"
          onPress={() => {
            setFollowed(true);
            void follow(token, v.id).catch(() => setFollowed(false));
          }}
        />
      </View>
    </View>
  );

  return (
    <ProfileIdentity
      view={v}
      token={token}
      isOwner={v.isOwnProfile}
      onRefetch={() => void view.refetch()}
      headerExtra={headerExtra}
    />
  );
}
