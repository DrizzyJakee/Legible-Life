import type { Category, FeedItem, RatingPostPayload } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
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

import { fetchProfileActivity } from '../../src/api/profile';
import { useSession } from '../../src/auth/useSession';
import { ScreenContainer } from '../../src/components/forms';
import { postHref } from '../../src/routes';
import { Icon, type IconName, StarRating } from '../../src/ui';

type RatingsTab = 'all' | 'places' | 'movies' | 'shows' | 'books' | 'music';
type RatingFeedItem = FeedItem & { type: 'rating'; payload: RatingPostPayload };

const TABS: { key: RatingsTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'places', label: 'Places' },
  { key: 'movies', label: 'Movies' },
  { key: 'shows', label: 'TV Shows' },
  { key: 'books', label: 'Books' },
  { key: 'music', label: 'Music' },
];

function isRatingItem(item: FeedItem): item is RatingFeedItem {
  return item.type === 'rating';
}

function tabForCategory(category: Category): RatingsTab {
  if (category === 'movie') return 'movies';
  if (category === 'show') return 'shows';
  if (category === 'book') return 'books';
  if (category === 'album' || category === 'song' || category === 'podcast') return 'music';
  if (category === 'restaurant' || category === 'bar' || category === 'place') return 'places';
  return 'all';
}

function iconForCategory(category: Category): IconName {
  switch (category) {
    case 'movie':
      return 'movie';
    case 'show':
      return 'tv';
    case 'book':
      return 'book';
    case 'album':
    case 'song':
    case 'podcast':
      return 'album';
    case 'restaurant':
      return 'restaurant';
    case 'bar':
      return 'bar';
    case 'place':
      return 'pin';
    case 'event':
      return 'event';
    default:
      return 'star';
  }
}

function categoryLabel(category: Category, title: string): string {
  if (category === 'show') return 'TV Show';
  if (category === 'album') return 'Album';
  if (category === 'song') return 'Song';
  if (category === 'place' && title.toLowerCase().includes('museum')) return 'Museum';
  return category.replace(/_/g, ' ');
}

function formatDisplayDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Rated recently';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `Rated on ${months[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

function RatingPoster({ item }: { item: RatingFeedItem }): React.JSX.Element {
  const source = item.mediaPreview?.[0]?.thumbnailUrl ?? item.mediaPreview?.[0]?.url;
  if (source) {
    return (
      <Image
        testID={`rating-poster-${item.id}`}
        source={{ uri: source }}
        contentFit="cover"
        style={styles.poster}
      />
    );
  }

  return (
    <View testID={`rating-poster-${item.id}`} style={[styles.poster, styles.posterFallback]}>
      <Icon name={iconForCategory(item.payload.category)} size={34} color={tokens.color.accent} />
    </View>
  );
}

function RatingRow({ item }: { item: RatingFeedItem }): React.JSX.Element {
  const router = useRouter();
  const payload = item.payload;
  return (
    <Pressable
      testID={`rating-row-${item.id}`}
      accessibilityRole="button"
      onPress={() => router.push(postHref(item.id))}
      style={styles.ratingRow}
    >
      <RatingPoster item={item} />
      <View style={styles.ratingBody}>
        <Text style={styles.ratingKind}>
          {categoryLabel(payload.category, payload.itemTitle).toUpperCase()}
        </Text>
        <Text numberOfLines={2} style={styles.ratingTitle}>
          {payload.itemTitle}
        </Text>
        {payload.itemSubtitle ? (
          <Text numberOfLines={1} style={styles.ratingSubtitle}>
            {payload.itemSubtitle}
          </Text>
        ) : null}
        <StarRating
          value={payload.ratingValue}
          size={18}
          showValue
          testID={`rating-stars-${item.id}`}
        />
        <Text style={styles.ratingDate}>{formatDisplayDate(item.createdAt)}</Text>
      </View>
      <View style={styles.ratingActions}>
        <Icon name={item.viewerState.saved ? 'bookmark-filled' : 'bookmark'} size={25} />
        <Icon name="ellipsis" size={24} />
      </View>
    </Pressable>
  );
}

export default function RatingsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, session } = useSession();
  const token = session?.access_token ?? '';
  const username = profile?.username ?? '';
  const [activeTab, setActiveTab] = useState<RatingsTab>('all');
  const [query, setQuery] = useState('');

  const activity = useQuery({
    queryKey: ['profile-activity', username, 'ratings'],
    enabled: Boolean(session && username),
    queryFn: () => fetchProfileActivity(token, username),
  });

  const ratings = useMemo(() => {
    return (activity.data?.items ?? [])
      .filter(isRatingItem)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [activity.data?.items]);

  const filteredRatings = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return ratings.filter((item) => {
      const payload = item.payload;
      const matchesTab = activeTab === 'all' || tabForCategory(payload.category) === activeTab;
      const haystack =
        `${payload.itemTitle} ${payload.itemSubtitle ?? ''} ${payload.category}`.toLowerCase();
      const matchesQuery = normalized.length === 0 || haystack.includes(normalized);
      return matchesTab && matchesQuery;
    });
  }, [activeTab, query, ratings]);

  if (!profile) {
    return (
      <ScreenContainer safeTop>
        <Text style={{ color: tokens.color.textMuted }}>Loading your ratings...</Text>
      </ScreenContainer>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + tokens.spacing.xl, paddingBottom: insets.bottom + 112 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            testID="ratings-back"
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={styles.headerButton}
          >
            <Icon name="chevron-left" size={32} color={tokens.color.text} weight={2.4} />
          </Pressable>
          <Text style={styles.headerTitle}>My Ratings</Text>
          <Pressable
            testID="ratings-filter"
            accessibilityRole="button"
            accessibilityLabel="Filter ratings"
            style={styles.headerButton}
          >
            <Icon name="filter" size={27} color={tokens.color.text} weight={2} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {TABS.map((tab) => {
            const selected = tab.key === activeTab;
            return (
              <Pressable
                key={tab.key}
                testID={`ratings-tab-${tab.key}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setActiveTab(tab.key)}
                style={styles.tabButton}
              >
                <Text style={[styles.tabLabel, selected ? styles.tabLabelSelected : null]}>
                  {tab.label}
                </Text>
                <View
                  style={[styles.tabUnderline, selected ? styles.tabUnderlineSelected : null]}
                />
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.searchBox}>
          <Icon name="search" size={23} color={tokens.color.textMuted} />
          <TextInput
            testID="ratings-search"
            value={query}
            onChangeText={setQuery}
            placeholder="Search your ratings..."
            placeholderTextColor={tokens.color.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
          />
        </View>

        <View style={styles.sortRow}>
          <View style={styles.sortTitle}>
            <Text style={styles.sortText}>Most Recent</Text>
            <Icon name="chevron-right" size={18} color={tokens.color.textMuted} weight={2.2} />
          </View>
          <Text style={styles.editText}>Edit</Text>
        </View>

        {activity.isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={tokens.color.accent} />
          </View>
        ) : filteredRatings.length > 0 ? (
          <View style={styles.ratingList}>
            {filteredRatings.map((item) => (
              <RatingRow key={item.id} item={item} />
            ))}
          </View>
        ) : (
          <View testID="ratings-empty" style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No ratings found</Text>
            <Text style={styles.emptyText}>Try another category or search term.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.color.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: tokens.spacing.xl,
    gap: tokens.spacing.lg,
  },
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 28,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 34,
  },
  tabs: {
    minWidth: '100%',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.divider,
  },
  tabButton: {
    minWidth: 104,
    alignItems: 'center',
    gap: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
  },
  tabLabel: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
    lineHeight: 24,
  },
  tabLabelSelected: {
    color: tokens.color.accent,
    fontFamily: tokens.fontFamily.semibold,
    fontWeight: tokens.fontWeight.semibold,
  },
  tabUnderline: {
    width: '100%',
    height: 3,
    backgroundColor: 'transparent',
  },
  tabUnderlineSelected: {
    backgroundColor: tokens.color.accent,
  },
  searchBox: {
    minHeight: 58,
    borderRadius: tokens.radius.xl,
    backgroundColor: tokens.color.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.lg,
  },
  searchInput: {
    flex: 1,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
    paddingVertical: 0,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: tokens.spacing.xs,
  },
  sortTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
  },
  sortText: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
    lineHeight: 24,
  },
  editText: {
    color: tokens.color.accent,
    fontFamily: tokens.fontFamily.semibold,
    fontSize: tokens.fontSize.lg,
    fontWeight: tokens.fontWeight.semibold,
  },
  loading: {
    paddingVertical: tokens.spacing.xxl,
  },
  ratingList: {
    gap: tokens.spacing.sm,
  },
  ratingRow: {
    minHeight: 160,
    borderRadius: tokens.radius.xl,
    backgroundColor: tokens.color.surface,
    flexDirection: 'row',
    gap: tokens.spacing.lg,
    padding: tokens.spacing.md,
    ...tokens.elevation.card,
  },
  poster: {
    width: 128,
    height: 128,
    borderRadius: tokens.radius.md,
    overflow: 'hidden',
  },
  posterFallback: {
    backgroundColor: tokens.color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingBody: {
    flex: 1,
    minWidth: 0,
    gap: tokens.spacing.xs,
  },
  ratingKind: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.semibold,
    fontSize: tokens.fontSize.sm,
    fontWeight: tokens.fontWeight.semibold,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  ratingTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.xl,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 28,
  },
  ratingSubtitle: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    lineHeight: 22,
  },
  ratingDate: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    lineHeight: 22,
  },
  ratingActions: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: tokens.spacing.xs,
  },
  emptyCard: {
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.xl,
    padding: tokens.spacing.xl,
    gap: tokens.spacing.xs,
    ...tokens.elevation.card,
  },
  emptyTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.lg,
    fontWeight: tokens.fontWeight.bold,
  },
  emptyText: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
  },
});
