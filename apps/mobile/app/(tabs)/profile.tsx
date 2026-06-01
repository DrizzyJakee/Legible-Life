import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchProfileView } from '../../src/api/profile';
import { useAuth } from '../../src/auth/useAuth';
import { useSession } from '../../src/auth/useSession';
import { ScreenContainer } from '../../src/components/forms';
import {
  accoladesHref,
  listHref,
  profileNetworkHref,
  ratingsHref,
  ROUTES,
  settingsHref,
  toHref,
} from '../../src/routes';
import { Avatar, Icon, type IconName } from '../../src/ui';

type StatLabel = 'Ratings' | 'Lists' | 'Followers' | 'Following';

function Stat({
  label,
  value,
  onPress,
}: {
  label: StatLabel;
  value: number;
  onPress?: () => void;
}): React.JSX.Element {
  const body = (
    <>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        testID={`profile-stat-${label}`}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={onPress}
        style={styles.stat}
      >
        {body}
      </Pressable>
    );
  }

  return (
    <View testID={`profile-stat-${label}`} style={styles.stat}>
      {body}
    </View>
  );
}

function StatDivider(): React.JSX.Element {
  return <View style={styles.statDivider} />;
}

function MenuRow({
  icon,
  title,
  subtitle,
  testID,
  onPress,
  iconBackground = false,
  showChevron = true,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  testID?: string;
  onPress?: () => void;
  iconBackground?: boolean;
  showChevron?: boolean;
}): React.JSX.Element {
  const body = (
    <>
      <View style={[styles.rowIconSlot, iconBackground ? styles.rowIconBubble : null]}>
        <Icon
          name={icon}
          size={iconBackground ? 22 : 28}
          color={tokens.color.accent}
          weight={2.2}
        />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {showChevron ? (
        <Icon name="chevron-right" size={24} color={tokens.color.textMuted} weight={2.4} />
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={styles.row}>
        {body}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={styles.row}>
      {body}
    </View>
  );
}

function RowDivider(): React.JSX.Element {
  return <View style={styles.rowDivider} />;
}

/**
 * Own Profile tab, styled to the reference: identity summary, stat strip, and
 * account/action rows. The full rich identity tabs remain available on public
 * profile screens via `ProfileIdentity`.
 */
export default function ProfileTab(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
      <ScreenContainer safeTop>
        <Text style={{ color: tokens.color.textMuted }}>Loading your profile...</Text>
      </ScreenContainer>
    );
  }

  if (!view.data) {
    return (
      <ScreenContainer safeTop>
        <Text testID="profile-loading" style={{ color: tokens.color.textMuted }}>
          Loading...
        </Text>
      </ScreenContainer>
    );
  }

  const displayName = view.data.displayName;
  const username = view.data.username;
  const bio = view.data.bio?.trim();

  return (
    <ScrollView
      testID="profile-identity"
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + tokens.spacing.xl, paddingBottom: insets.bottom + 112 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <Text style={styles.title}>Profile</Text>
        <Pressable
          testID="profile-settings-button"
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={() => router.push(settingsHref())}
          style={styles.settingsButton}
        >
          <Icon name="settings" size={30} color={tokens.color.text} weight={2.3} />
        </Pressable>
      </View>

      <View style={styles.hero}>
        <Avatar url={view.data.avatarUrl} name={displayName} size={96} />
        <View style={styles.heroCopy}>
          <Text style={styles.displayName}>{displayName}</Text>
          <Text style={styles.handle}>{`@${username}`}</Text>
          {bio ? <Text style={styles.bio}>{bio}</Text> : null}
        </View>
      </View>

      <View testID="profile-stats" style={styles.stats}>
        <Stat
          label="Ratings"
          value={view.data.counts.ratings}
          onPress={() => router.push(ratingsHref())}
        />
        <StatDivider />
        <Stat
          label="Lists"
          value={view.data.counts.lists}
          onPress={() => router.push(listHref())}
        />
        <StatDivider />
        <Stat
          label="Followers"
          value={view.data.counts.followers}
          onPress={() => router.push(profileNetworkHref(username, 'followers'))}
        />
        <StatDivider />
        <Stat
          label="Following"
          value={view.data.counts.following}
          onPress={() => router.push(profileNetworkHref(username, 'following'))}
        />
      </View>

      <View style={styles.card}>
        <MenuRow
          testID="profile-menu-ratings"
          icon="star-filled"
          title="My Ratings"
          subtitle="See all the things you've rated"
          onPress={() => router.push(ratingsHref())}
        />
        <RowDivider />
        <MenuRow
          testID="profile-menu-lists"
          icon="bookmark"
          title="My Lists"
          subtitle="View and manage your lists"
          onPress={() => router.push(listHref())}
        />
        <RowDivider />
        <MenuRow
          testID="profile-menu-saved"
          icon="heart"
          title="Saved"
          subtitle="Your saved items and places"
        />
        <RowDivider />
        <MenuRow
          testID="friends-button"
          icon="users"
          title="Following"
          subtitle="People you follow"
          onPress={() => router.push(toHref(ROUTES.friends))}
        />
        <RowDivider />
        <MenuRow
          testID="edit-profile-button"
          icon="person"
          title="Account"
          subtitle="Edit your profile and preferences"
          onPress={() => router.push(toHref(ROUTES.editProfile))}
        />
      </View>

      <View style={styles.card}>
        <MenuRow
          testID="profile-activity-button"
          icon="bar-chart"
          title="Your Activity"
          subtitle="See your stats and insights"
          iconBackground
          onPress={() => router.push(accoladesHref())}
        />
      </View>

      <View style={styles.card}>
        <MenuRow
          testID="sign-out-button"
          icon="log-out"
          title="Log Out"
          showChevron={false}
          onPress={() => {
            void auth.signOut().finally(() => {
              router.replace(toHref(ROUTES.welcome));
            });
          }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.color.background,
  },
  content: {
    paddingHorizontal: tokens.spacing.xl,
    gap: tokens.spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: tokens.color.text,
    fontFamily: 'Georgia',
    fontSize: 42,
    fontWeight: '700',
    lineHeight: 50,
  },
  settingsButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xl,
  },
  heroCopy: {
    flex: 1,
    gap: tokens.spacing.xs,
  },
  displayName: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 30,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 36,
  },
  handle: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.semibold,
    fontSize: tokens.fontSize.lg,
    fontWeight: tokens.fontWeight.semibold,
    lineHeight: 24,
  },
  bio: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
    lineHeight: 28,
    marginTop: tokens.spacing.xs,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.spacing.sm,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: tokens.spacing.xs,
  },
  statValue: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.xl,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 28,
  },
  statLabel: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    lineHeight: 22,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 44,
    backgroundColor: tokens.color.divider,
  },
  card: {
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.xl,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.md,
    ...tokens.elevation.card,
  },
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.lg,
  },
  rowIconSlot: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconBubble: {
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.accentSoft,
  },
  rowCopy: {
    flex: 1,
    gap: tokens.spacing.xxs,
  },
  rowTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.xl,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 28,
  },
  rowSubtitle: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    lineHeight: 22,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 56,
    backgroundColor: tokens.color.divider,
  },
});
