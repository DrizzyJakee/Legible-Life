import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { fetchProfileView } from '../../src/api/profile';
import { useAuth } from '../../src/auth/useAuth';
import { useSession } from '../../src/auth/useSession';
import { ScreenContainer } from '../../src/components/forms';
import { ProfileIdentity } from '../../src/components/ProfileIdentity';
import { ROUTES, toHref } from '../../src/routes';
import { Button } from '../../src/ui';

function ActionButton({
  testID,
  label,
  onPress,
  tone,
}: {
  testID: string;
  label: string;
  onPress: () => void;
  tone?: 'accent';
}): React.JSX.Element {
  return (
    <Button
      testID={testID}
      label={label}
      variant={tone === 'accent' ? 'secondary' : 'primary'}
      onPress={onPress}
    />
  );
}

/**
 * The own Profile tab (project J1–J5). The full identity surface via
 * `ProfileIdentity`, with the Edit / Friends / Sign-out owner affordances in the
 * header slot. Replaces the Phase-4 header-plus-counts screen.
 */
export default function ProfileTab(): React.JSX.Element {
  const router = useRouter();
  const { profile, session } = useSession();
  const auth = useAuth();
  const token = session?.access_token ?? '';

  const view = useQuery({
    queryKey: ['profile-view', profile?.username],
    enabled: Boolean(profile && session),
    queryFn: () => fetchProfileView(token, profile?.username ?? ''),
  });

  if (!profile) {
    return (
      <ScreenContainer>
        <Text style={{ color: tokens.color.textMuted }}>Loading your profile...</Text>
      </ScreenContainer>
    );
  }
  if (!view.data) {
    return (
      <ScreenContainer>
        <Text testID="profile-loading" style={{ color: tokens.color.textMuted }}>
          Loading...
        </Text>
      </ScreenContainer>
    );
  }

  const headerExtra = (
    <>
      <ActionButton
        testID="edit-profile-button"
        label="Edit Profile"
        onPress={() => router.push(toHref(ROUTES.editProfile))}
      />
      <ActionButton
        testID="friends-button"
        label="Friends & Suggestions"
        onPress={() => router.push(toHref(ROUTES.friends))}
      />
      <ActionButton
        testID="sign-out-button"
        label="Sign out"
        tone="accent"
        onPress={() => {
          void auth.signOut().finally(() => {
            router.replace(toHref(ROUTES.welcome));
          });
        }}
      />
    </>
  );

  return (
    <ProfileIdentity
      view={view.data}
      token={token}
      isOwner
      onRefetch={() => void view.refetch()}
      headerExtra={headerExtra}
    />
  );
}
