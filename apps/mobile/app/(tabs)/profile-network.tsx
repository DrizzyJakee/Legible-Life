import { tokens } from '@legible/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  fetchProfileFollowers,
  fetchProfileFollowing,
  follow,
  removeFollower,
  unfollow,
  type FriendSummary,
} from '../../src/api/social';
import { useSession } from '../../src/auth/useSession';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import {
  profileHref,
  profileNetworkHref,
  ROUTES,
  toHref,
  type ProfileNetworkKind,
} from '../../src/routes';
import { Avatar, Icon } from '../../src/ui';

type SortMode = 'default' | 'ratings' | 'name';

function normalizeKind(kind: string | string[] | undefined): ProfileNetworkKind {
  return kind === 'followers' ? 'followers' : 'following';
}

function titleFor(kind: ProfileNetworkKind): string {
  return kind === 'followers' ? 'Followers' : 'Following';
}

function sortLabel(sortMode: SortMode): string {
  if (sortMode === 'ratings') return 'Most ratings';
  if (sortMode === 'name') return 'Name';
  return 'Default';
}

function personRatings(person: FriendSummary): number {
  return person.counts?.ratings ?? 0;
}

function personLists(person: FriendSummary): number {
  return person.counts?.lists ?? 0;
}

function filterAndSortPeople({
  people,
  query,
  creatorsOnly,
  sortMode,
  descending,
}: {
  people: FriendSummary[];
  query: string;
  creatorsOnly: boolean;
  sortMode: SortMode;
  descending: boolean;
}): FriendSummary[] {
  const q = query.trim().toLowerCase().replace(/^@/, '');
  const filtered = people.filter((p) => {
    const matchesQuery =
      !q || p.displayName.toLowerCase().includes(q) || p.username.toLowerCase().includes(q);
    return matchesQuery && (!creatorsOnly || p.isCreator);
  });

  return [...filtered].sort((a, b) => {
    if (sortMode === 'ratings') {
      const delta = personRatings(b) - personRatings(a);
      return descending ? delta : -delta;
    }
    if (sortMode === 'name') {
      const delta = a.displayName.localeCompare(b.displayName);
      return descending ? -delta : delta;
    }
    return 0;
  });
}

function SegmentedHeader({
  kind,
  username,
}: {
  kind: ProfileNetworkKind;
  username: string;
}): React.JSX.Element {
  const router = useRouter();
  return (
    <View style={styles.segmentWrap}>
      {(['following', 'followers'] as const).map((nextKind) => {
        const active = kind === nextKind;
        return (
          <Pressable
            key={nextKind}
            testID={`profile-network-tab-${nextKind}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) router.replace(profileNetworkHref(username, nextKind));
            }}
            style={styles.segment}
          >
            <Text style={[styles.segmentText, active ? styles.segmentTextActive : null]}>
              {titleFor(nextKind)}
            </Text>
            <View style={[styles.segmentRule, active ? styles.segmentRuleActive : null]} />
          </Pressable>
        );
      })}
    </View>
  );
}

function ActionButton({
  label,
  active,
  pending,
  testID,
  onPress,
}: {
  label: string;
  active: boolean;
  pending: boolean;
  testID: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled: pending }}
      disabled={pending}
      onPress={onPress}
      style={[styles.actionButton, active ? styles.actionButtonActive : null]}
    >
      <Text style={[styles.actionButtonText, active ? styles.actionButtonTextActive : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

function NetworkRow({
  person,
  isSelf,
  isOwnFollowersList,
  pending,
  onOpen,
  onToggleFollow,
  onRemove,
}: {
  person: FriendSummary;
  isSelf: boolean;
  isOwnFollowersList: boolean;
  pending: boolean;
  onOpen: () => void;
  onToggleFollow: () => void;
  onRemove: () => void;
}): React.JSX.Element {
  const isFollowing = Boolean(person.viewerIsFollowing);
  const action = isSelf ? (
    <Text style={styles.youLabel}>You</Text>
  ) : isOwnFollowersList ? (
    <ActionButton
      testID={`remove-follower-${person.id}`}
      label="Remove"
      active
      pending={pending}
      onPress={onRemove}
    />
  ) : (
    <ActionButton
      testID={`follow-toggle-${person.id}`}
      label={isFollowing ? 'Following' : 'Follow'}
      active={isFollowing}
      pending={pending}
      onPress={onToggleFollow}
    />
  );

  return (
    <View testID={`profile-network-row-${person.id}`} style={styles.row}>
      <Pressable
        testID={`network-open-${person.id}`}
        accessibilityRole="button"
        onPress={onOpen}
        style={styles.identity}
      >
        <View style={[styles.avatarRing, isFollowing ? styles.avatarRingActive : null]}>
          <Avatar url={person.avatarUrl ?? undefined} name={person.displayName} size={70} />
        </View>
        <View style={styles.copy}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {person.displayName}
            </Text>
            {person.isCreator ? (
              <Icon name="verified" size={17} color="#1677D2" weight={2.4} />
            ) : null}
          </View>
          <Text numberOfLines={1} style={styles.handle}>
            {`@${person.username}`}
          </Text>
          {person.bio ? (
            <Text numberOfLines={1} style={styles.bio}>
              {person.bio}
            </Text>
          ) : null}
          <Text numberOfLines={1} style={styles.meta}>
            {`${personRatings(person)} Ratings   ·   ${personLists(person)} Lists`}
          </Text>
        </View>
      </Pressable>
      <View style={styles.rowActions}>
        {action}
        <Pressable
          testID={`profile-network-more-${person.id}`}
          accessibilityRole="button"
          accessibilityLabel={`More options for ${person.displayName}`}
          hitSlop={8}
          style={styles.moreButton}
        >
          <Icon name="ellipsis" size={25} color={tokens.color.text} />
        </Pressable>
      </View>
    </View>
  );
}

export default function ProfileNetworkScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ username?: string; kind?: string }>();
  const username = String(params.username ?? '');
  const kind = normalizeKind(params.kind);
  const title = titleFor(kind);
  const [query, setQuery] = useState('');
  const [creatorsOnly, setCreatorsOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [descending, setDescending] = useState(true);
  const [removeTarget, setRemoveTarget] = useState<FriendSummary | null>(null);
  const { session, profile } = useSession();
  const token = session?.access_token ?? '';
  const enabled = Boolean(session && username);
  const qc = useQueryClient();

  const people = useQuery({
    queryKey: ['profile-network', username, kind],
    enabled,
    queryFn: () =>
      kind === 'followers'
        ? fetchProfileFollowers(token, username)
        : fetchProfileFollowing(token, username),
  });

  const isOwnProfile = profile?.username === username;
  const allPeople = people.data ?? [];
  const visiblePeople = useMemo(
    () =>
      filterAndSortPeople({
        people: allPeople,
        query,
        creatorsOnly,
        sortMode,
        descending,
      }),
    [allPeople, creatorsOnly, descending, query, sortMode],
  );

  const invalidate = (): void => {
    void qc.invalidateQueries({ queryKey: ['profile-network'] });
    void qc.invalidateQueries({ queryKey: ['profile-view'] });
  };

  const followM = useMutation({
    mutationFn: ({ id, viewerIsFollowing }: { id: string; viewerIsFollowing: boolean }) =>
      viewerIsFollowing ? unfollow(token, id) : follow(token, id),
    onSuccess: invalidate,
  });

  const removeM = useMutation({
    mutationFn: (id: string) => removeFollower(token, id),
    onSuccess: invalidate,
  });

  const loading = people.isLoading || !enabled;
  const emptyText =
    query.trim().length > 0 || creatorsOnly
      ? `No ${kind} match these filters.`
      : kind === 'followers'
        ? 'No followers yet.'
        : 'Not following anyone yet.';

  return (
    <View style={styles.screen}>
      <ScrollView
        testID="profile-network-screen"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + tokens.spacing.md,
            paddingBottom: insets.bottom + 112,
          },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            testID="profile-network-back"
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.headerIcon}
          >
            <Icon name="chevron-left" size={35} color={tokens.color.text} weight={2} />
          </Pressable>
          <Text testID="profile-network-title" style={styles.title}>
            {title}
          </Text>
          <Pressable
            testID="profile-network-add"
            accessibilityRole="button"
            accessibilityLabel="Find people"
            onPress={() => router.push(toHref(ROUTES.friends))}
            hitSlop={10}
            style={styles.headerIcon}
          >
            <Icon name="person-add" size={34} color={tokens.color.text} weight={1.9} />
          </Pressable>
        </View>

        <SegmentedHeader kind={kind} username={username} />

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Icon name="search" size={27} color={tokens.color.text} weight={1.9} />
            <TextInput
              testID="profile-network-search"
              value={query}
              onChangeText={setQuery}
              placeholder={`Search ${kind}...`}
              placeholderTextColor="#6F6F75"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
          </View>
          <Pressable
            testID="profile-network-filter"
            accessibilityRole="button"
            accessibilityState={{ selected: creatorsOnly }}
            accessibilityLabel="Filter creators"
            onPress={() => setCreatorsOnly((value) => !value)}
            style={[styles.filterButton, creatorsOnly ? styles.filterButtonActive : null]}
          >
            <Icon
              name="filter"
              size={26}
              color={creatorsOnly ? tokens.color.accent : tokens.color.text}
              weight={1.9}
            />
          </Pressable>
        </View>

        <View style={styles.sortRow}>
          <Pressable
            testID="profile-network-sort-mode"
            accessibilityRole="button"
            onPress={() =>
              setSortMode((current) =>
                current === 'default' ? 'ratings' : current === 'ratings' ? 'name' : 'default',
              )
            }
            style={styles.sortLabelButton}
          >
            <Text style={styles.sortText}>Sort by: {sortLabel(sortMode)}</Text>
            <View style={styles.sortChevron}>
              <Icon name="chevron-right" size={18} color={tokens.color.text} weight={2.1} />
            </View>
          </Pressable>
          <Pressable
            testID="profile-network-sort-direction"
            accessibilityRole="button"
            accessibilityLabel="Toggle sort direction"
            onPress={() => setDescending((value) => !value)}
            style={styles.sortDirection}
          >
            <Text style={styles.sortDirectionText}>{descending ? '↓↑' : '↑↓'}</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator testID="profile-network-loading" color={tokens.color.accent} />
        ) : people.isError ? (
          <View style={styles.emptyCard}>
            <Text testID="profile-network-error" style={styles.emptyText}>
              Could not load {kind}.
            </Text>
          </View>
        ) : visiblePeople.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text testID="profile-network-empty" style={styles.emptyText}>
              {emptyText}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {visiblePeople.map((person) => {
              const followPending = followM.isPending && followM.variables?.id === person.id;
              const removePending = removeM.isPending && removeM.variables === person.id;
              return (
                <NetworkRow
                  key={person.id}
                  person={person}
                  isSelf={person.id === profile?.id}
                  isOwnFollowersList={kind === 'followers' && isOwnProfile}
                  pending={followPending || removePending}
                  onOpen={() => router.push(profileHref(person.username))}
                  onToggleFollow={() =>
                    followM.mutate({
                      id: person.id,
                      viewerIsFollowing: Boolean(person.viewerIsFollowing),
                    })
                  }
                  onRemove={() => setRemoveTarget(person)}
                />
              );
            })}
          </View>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={removeTarget !== null}
        title="Remove follower?"
        message={`${removeTarget?.displayName ?? 'This person'} will stop following you. They will not be notified.`}
        confirmLabel="Remove"
        onConfirm={() => {
          if (removeTarget) removeM.mutate(removeTarget.id);
          setRemoveTarget(null);
        }}
        onCancel={() => setRemoveTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFCF8',
  },
  content: {
    paddingHorizontal: 28,
    gap: 18,
  },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 32,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 38,
  },
  segmentWrap: {
    marginHorizontal: -28,
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.divider,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    gap: 22,
    paddingTop: 8,
  },
  segmentText: {
    color: '#5B5B63',
    fontFamily: tokens.fontFamily.bold,
    fontSize: 21,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 26,
  },
  segmentTextActive: {
    color: tokens.color.accent,
  },
  segmentRule: {
    height: 3,
    alignSelf: 'stretch',
    backgroundColor: 'transparent',
  },
  segmentRuleActive: {
    backgroundColor: tokens.color.accent,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
    marginTop: 12,
  },
  searchBox: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
    backgroundColor: '#F4F1EF',
    borderRadius: 20,
    paddingHorizontal: tokens.spacing.lg,
  },
  searchInput: {
    flex: 1,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 19,
    lineHeight: 24,
    paddingVertical: 0,
  },
  filterButton: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.lg,
    backgroundColor: '#F8F5F2',
    borderWidth: 1,
    borderColor: '#EEE8E3',
  },
  filterButtonActive: {
    borderColor: tokens.color.accent,
    backgroundColor: tokens.color.accentSoft,
  },
  sortRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sortLabelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
  },
  sortText: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 18,
    lineHeight: 24,
  },
  sortChevron: {
    transform: [{ rotate: '90deg' }],
  },
  sortDirection: {
    width: 45,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortDirectionText: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 27,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 31,
  },
  list: {
    marginTop: -4,
  },
  row: {
    minHeight: 154,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8E3DE',
  },
  identity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.lg,
  },
  avatarRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarRingActive: {
    borderColor: tokens.color.accent,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: tokens.spacing.xxs,
  },
  nameLine: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
  },
  name: {
    flexShrink: 1,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 20,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 25,
  },
  handle: {
    color: '#6F6F75',
    fontFamily: tokens.fontFamily.medium,
    fontSize: 14,
    lineHeight: 19,
  },
  bio: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.regular,
    fontSize: 15,
    lineHeight: 20,
  },
  meta: {
    color: '#6F6F75',
    fontFamily: tokens.fontFamily.medium,
    fontSize: 14,
    lineHeight: 19,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.lg,
  },
  actionButton: {
    minWidth: 122,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.color.accent,
    backgroundColor: 'transparent',
  },
  actionButtonActive: {
    borderColor: tokens.color.divider,
    backgroundColor: '#FFFCF8',
  },
  actionButtonText: {
    color: tokens.color.accent,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 17,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 21,
  },
  actionButtonTextActive: {
    color: tokens.color.text,
  },
  moreButton: {
    width: 28,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  youLabel: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.sm,
  },
  emptyCard: {
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.color.surface,
    padding: tokens.spacing.lg,
  },
  emptyText: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.regular,
    fontSize: tokens.fontSize.sm,
    lineHeight: 20,
  },
});
