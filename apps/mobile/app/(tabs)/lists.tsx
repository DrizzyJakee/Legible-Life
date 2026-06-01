// Personal Lists tab. The data comes from the current profile's list summaries;
// the visual shell mirrors the Lists product mockup with a create affordance,
// two underline tabs, search, filter button, and compact list rows.

import type { RankingSummary, Visibility } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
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

import { fetchProfileView } from '../../src/api/profile';
import { useSession } from '../../src/auth/useSession';
import { CollageCover } from '../../src/components/CollageCover';
import { listHref, listNewHref } from '../../src/routes';
import { Icon } from '../../src/ui';

type ListsScope = 'my' | 'saved';
type VisibilityFilter = 'all' | Visibility;
type SummaryWithCount = RankingSummary & { itemCount?: number };

const TABS: ReadonlyArray<{ key: ListsScope; label: string }> = [
  { key: 'my', label: 'My Lists' },
  { key: 'saved', label: 'Saved Lists' },
];

export default function ListsTab(): React.JSX.Element {
  const { session, profile } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<ListsScope>('my');
  const [query, setQuery] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');

  const profileView = useQuery({
    queryKey: ['profile-view', profile?.username, 'lists'],
    enabled: Boolean(session && profile?.username),
    queryFn: () => fetchProfileView(token, profile?.username ?? ''),
  });

  const myLists = profileView.data?.lists ?? [];
  const savedLists: RankingSummary[] = [];
  const activeLists = tab === 'my' ? myLists : savedLists;

  const lists = useMemo(() => {
    const term = query.trim().toLowerCase();
    return activeLists.filter((list) => {
      const matchesTerm = term.length === 0 || list.title.toLowerCase().includes(term);
      const matchesVisibility =
        visibilityFilter === 'all' ? true : list.visibility === visibilityFilter;
      return matchesTerm && matchesVisibility;
    });
  }, [activeLists, query, visibilityFilter]);

  const isLoading = tab === 'my' && profileView.isLoading;

  function openList(id: string): void {
    router.push(listHref(id));
  }

  function cycleVisibilityFilter(): void {
    setVisibilityFilter((current) => {
      if (current === 'all') return 'public';
      if (current === 'public') return 'private';
      if (current === 'private') return 'friends';
      return 'all';
    });
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 22,
            paddingBottom: 112 + insets.bottom,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Lists</Text>
            <Text style={styles.subtitle}>Your lists, all in one place.</Text>
          </View>
          <Pressable
            testID="lists-create"
            accessibilityRole="button"
            accessibilityLabel="Create list"
            onPress={() => router.push(listNewHref())}
            style={styles.createButton}
          >
            <View style={styles.createCircle}>
              <Icon name="plus" size={30} color={tokens.color.accent} weight={1.8} />
            </View>
          </Pressable>
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((segment) => {
            const active = segment.key === tab;
            return (
              <Pressable
                key={segment.key}
                testID={`lists-tab-${segment.key}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(segment.key)}
                style={styles.tabButton}
              >
                <Text style={[styles.tabLabel, active ? styles.tabLabelActive : null]}>
                  {segment.label}
                </Text>
                <View style={[styles.tabIndicator, active ? styles.tabIndicatorActive : null]} />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Icon name="search" size={23} color={tokens.color.textMuted} weight={2} />
            <TextInput
              testID="lists-search"
              accessibilityLabel="Search your lists"
              value={query}
              onChangeText={setQuery}
              placeholder="Search your lists"
              placeholderTextColor={tokens.color.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
          </View>
          <Pressable
            testID="lists-filter"
            accessibilityRole="button"
            accessibilityLabel="Filter lists"
            onPress={cycleVisibilityFilter}
            style={[
              styles.filterButton,
              visibilityFilter !== 'all' ? styles.filterButtonActive : null,
            ]}
          >
            <Icon
              name="filter"
              size={28}
              color={visibilityFilter === 'all' ? tokens.color.textMuted : tokens.color.accent}
              weight={1.8}
            />
          </Pressable>
        </View>

        <View testID="hub-list" style={styles.listStack}>
          {isLoading ? <ActivityIndicator color={tokens.color.accent} /> : null}
          {!isLoading && lists.length === 0 ? (
            <View testID="hub-empty" style={styles.emptyState}>
              <Icon name="lists" size={34} color={tokens.color.accent} />
              <Text style={styles.emptyText}>
                {tab === 'my' ? 'No lists here yet.' : 'No saved lists yet.'}
              </Text>
            </View>
          ) : null}
          {lists.map((summary) => (
            <ListRow
              key={summary.id}
              summary={summary}
              onPress={() => openList(summary.id)}
              onActionsPress={() => openList(summary.id)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function ListRow({
  summary,
  onPress,
  onActionsPress,
}: {
  summary: RankingSummary;
  onPress: () => void;
  onActionsPress: () => void;
}): React.JSX.Element {
  const visibility = visibilityMeta(summary.visibility);
  const itemCount = (summary as SummaryWithCount).itemCount ?? summary.previewItems.length;
  return (
    <Pressable
      testID={`list-card-${summary.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}
    >
      <CollageCover
        coverImageUrl={summary.coverImageUrl}
        previewItems={summary.previewItems}
        size={60}
      />
      <View style={styles.cardCopy}>
        <Text numberOfLines={1} style={styles.cardTitle}>
          {summary.title}
        </Text>
        <Text style={styles.cardCount}>
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </Text>
        <View style={styles.visibilityRow}>
          <Icon name={visibility.icon} size={16} color={tokens.color.textMuted} weight={2} />
          <Text style={styles.visibilityText}>{visibility.label}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Actions for ${summary.title}`}
        hitSlop={10}
        onPress={onActionsPress}
        style={styles.moreButton}
      >
        <Icon name="ellipsis" size={26} color={tokens.color.textMuted} />
      </Pressable>
    </Pressable>
  );
}

function visibilityMeta(visibility: Visibility): {
  icon: 'globe' | 'lock' | 'users';
  label: string;
} {
  switch (visibility) {
    case 'private':
      return { icon: 'lock', label: 'Private' };
    case 'friends':
      return { icon: 'users', label: 'Friends' };
    case 'public':
    default:
      return { icon: 'globe', label: 'Public' };
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.color.background,
  },
  content: {
    paddingHorizontal: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: tokens.spacing.lg,
  },
  headerCopy: {
    flex: 1,
    paddingTop: 10,
  },
  title: {
    color: tokens.color.text,
    fontFamily: 'Georgia',
    fontSize: tokens.fontSize.display,
    fontWeight: '700',
    lineHeight: 42,
  },
  subtitle: {
    marginTop: tokens.spacing.sm,
    color: '#606A70',
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    lineHeight: 22,
  },
  createButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 7,
  },
  createCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.color.surface,
    borderWidth: 1,
    borderColor: '#EEE5DC',
    ...tokens.elevation.card,
  },
  tabs: {
    marginTop: 34,
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.divider,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
  },
  tabLabel: {
    color: '#606A70',
    fontFamily: tokens.fontFamily.semibold,
    fontSize: tokens.fontSize.md,
    fontWeight: tokens.fontWeight.semibold,
    lineHeight: 22,
    paddingBottom: tokens.spacing.md,
  },
  tabLabelActive: {
    color: tokens.color.accent,
  },
  tabIndicator: {
    height: 2,
    alignSelf: 'stretch',
    backgroundColor: 'transparent',
  },
  tabIndicatorActive: {
    backgroundColor: tokens.color.accent,
  },
  searchRow: {
    marginTop: tokens.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchBox: {
    flex: 1,
    minHeight: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
    paddingHorizontal: tokens.spacing.lg,
  },
  searchInput: {
    flex: 1,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.regular,
    fontSize: tokens.fontSize.md,
    minHeight: 44,
  },
  filterButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  filterButtonActive: {
    borderColor: tokens.color.accent,
  },
  listStack: {
    marginTop: tokens.spacing.xl,
    gap: 12,
  },
  card: {
    minHeight: 78,
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.color.surface,
    borderWidth: 1,
    borderColor: '#F1E9E0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: tokens.spacing.sm,
    paddingLeft: 9,
    paddingRight: 18,
    ...tokens.elevation.card,
  },
  cardPressed: {
    opacity: 0.86,
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  cardTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.lg,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 23,
  },
  cardCount: {
    color: '#5F666B',
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.sm,
    lineHeight: 19,
  },
  visibilityRow: {
    marginTop: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  visibilityText: {
    color: '#5F666B',
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.sm,
    lineHeight: 18,
  },
  moreButton: {
    width: 34,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    alignItems: 'center',
    padding: tokens.spacing.xl,
    gap: tokens.spacing.sm,
  },
  emptyText: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    textAlign: 'center',
  },
});
