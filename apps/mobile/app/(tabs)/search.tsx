// Search discovery surface + existing query flow. Empty/below-minimum queries
// render the mockup-style For You landing; ready queries keep the Phase-6
// debounced backend search behavior and tap routing.

import type {
  ExternalItemResult,
  PersonResult,
  RankingResult,
  SearchItemResult,
  SearchTab,
} from '@legible/types';
import { tokens } from '@legible/ui';
import { isSearchQueryLongEnough } from '@legible/validators';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { importExternalItem, searchExternal, searchTab, searchTop } from '../../src/api/search';
import { useSession } from '../../src/auth/useSession';
import { Bell } from '../../src/components/Bell';
import { SearchResultRow, SectionHeader } from '../../src/components/SearchResults';
import { listHref, profileHref, rateHref } from '../../src/routes';
import { Avatar, Icon, StarRating, type IconName } from '../../src/ui';

type DiscoveryTab = 'for-you' | 'people' | 'titles' | 'lists' | 'places';

interface DiscoveryTabSpec {
  key: DiscoveryTab;
  label: string;
  icon: IconName;
}

interface SuggestedProfile {
  id: string;
  name: string;
  username: string;
  bio: string;
  followers: string;
  imageUrl: string;
}

interface SuggestedPlace {
  id: string;
  name: string;
  username: string;
  bio: string;
  followers: string;
  imageUrl: string;
}

type SuggestedCard = SuggestedProfile | SuggestedPlace;

interface FypPick {
  id: string;
  kind: 'book' | 'place' | 'list' | 'title';
  label: string;
  title: string;
  subtitle: string;
  meta: string;
  score?: number;
  imageUrl?: string;
  coverText?: string;
}

const DEBOUNCE_MS = 300;
const CONTENT_PADDING = tokens.spacing.lg;
const CARD_GAP = tokens.spacing.md;

const DISCOVERY_TABS: DiscoveryTabSpec[] = [
  { key: 'for-you', label: 'For You', icon: 'star' },
  { key: 'people', label: 'People', icon: 'person' },
  { key: 'titles', label: 'Titles', icon: 'book' },
  { key: 'lists', label: 'Lists', icon: 'lists' },
  { key: 'places', label: 'Places', icon: 'pin' },
];

const SUGGESTED_CARDS: SuggestedCard[] = [
  {
    id: 'jake',
    name: 'Jake Miller',
    username: 'jakemiller',
    bio: 'Lover of books, coffee and good design.',
    followers: '230 followers',
    imageUrl:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'maya',
    name: 'Maya Chen',
    username: 'mayachen',
    bio: 'Finding beauty in everyday things.',
    followers: '184 followers',
    imageUrl:
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'osteria',
    name: 'Osteria Francescana',
    username: 'osteriaf',
    bio: 'Three Michelin stars. Modena, Italy.',
    followers: '12.4K followers',
    imageUrl:
      'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'noah',
    name: 'Noah Patel',
    username: 'noahpatel',
    bio: 'Design enthusiast and coffee regular.',
    followers: '312 followers',
    imageUrl:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80',
  },
];

const FYP_PICKS: FypPick[] = [
  {
    id: 'atomic-habits',
    kind: 'book',
    label: 'BOOK',
    title: 'Atomic Habits',
    subtitle: 'James Clear',
    meta: '9.3',
    score: 9.3,
    coverText: 'Atomic Habits',
  },
  {
    id: 'tobys-estate',
    kind: 'place',
    label: 'PLACE',
    title: "Toby's Estate Coffee",
    subtitle: 'Brooklyn, New York',
    meta: '9.2',
    score: 9.2,
    imageUrl:
      'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=320&q=80',
  },
  {
    id: 'weekend-essentials',
    kind: 'list',
    label: 'LIST',
    title: 'Weekend Essentials',
    subtitle: 'By Maya Chen',
    meta: '128 saves',
    imageUrl:
      'https://images.unsplash.com/photo-1511988617509-a57c8a288659?auto=format&fit=crop&w=320&q=80',
    coverText: 'Weekend Essentials',
  },
  {
    id: 'dune-part-two',
    kind: 'title',
    label: 'TITLE',
    title: 'Dune: Part Two',
    subtitle: '2024 - Film',
    meta: '9.0',
    score: 9.0,
    imageUrl:
      'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=320&q=80',
  },
  {
    id: 'dolomites',
    kind: 'place',
    label: 'PLACE',
    title: 'Hiking in the Dolomites',
    subtitle: 'Trentino, Italy',
    meta: '8.7',
    score: 8.7,
    imageUrl:
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=320&q=80',
  },
];

const INITIAL_RECENT_SEARCHES = [
  'Osteria Francescana',
  'The Creative Act',
  'Tokyo cafes',
  'Weekend essentials',
  'Meditation books',
];

function backendTabFor(tab: DiscoveryTab): SearchTab {
  if (tab === 'for-you') return 'top';
  return tab;
}

function Header({
  query,
  onQueryChange,
}: {
  query: string;
  onQueryChange: (value: string) => void;
}): React.JSX.Element {
  return (
    <View style={{ gap: tokens.spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontSize: tokens.fontSize.display,
            fontWeight: tokens.fontWeight.bold,
          }}
        >
          Search
        </Text>
        <Bell />
      </View>
      <View
        style={{
          minHeight: 58,
          borderRadius: tokens.radius.pill,
          backgroundColor: tokens.color.surface,
          borderWidth: 1,
          borderColor: tokens.color.border,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: tokens.spacing.lg,
          gap: tokens.spacing.md,
          ...tokens.elevation.card,
        }}
      >
        <Icon name="search" size={23} color={tokens.color.textMuted} />
        <TextInput
          testID="search-input"
          accessibilityLabel="Search"
          value={query}
          onChangeText={onQueryChange}
          placeholder="Search people, titles, lists, places..."
          placeholderTextColor={tokens.color.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={{
            flex: 1,
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.regular,
            fontSize: tokens.fontSize.md,
            minHeight: 44,
          }}
        />
        {query.length > 0 ? (
          <Pressable
            testID="search-clear"
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            onPress={() => onQueryChange('')}
          >
            <Icon name="x" size={18} color={tokens.color.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function CategoryTabs({
  value,
  onChange,
}: {
  value: DiscoveryTab;
  onChange: (tab: DiscoveryTab) => void;
}): React.JSX.Element {
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: tokens.color.divider }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ minWidth: '100%', justifyContent: 'space-between' }}
      >
        {DISCOVERY_TABS.map((tab) => {
          const active = value === tab.key;
          const tint = active ? tokens.color.accent : tokens.color.text;
          return (
            <Pressable
              key={tab.key}
              testID={`search-tab-${tab.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(tab.key)}
              style={{
                width: 68,
                alignItems: 'center',
                gap: tokens.spacing.xs,
                paddingTop: tokens.spacing.sm,
                paddingBottom: tokens.spacing.md,
                borderBottomWidth: active ? 2 : 0,
                borderBottomColor: tokens.color.accent,
              }}
            >
              <Icon name={tab.icon} size={28} color={tint} weight={1.8} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
                style={{
                  color: tint,
                  fontFamily: active ? tokens.fontFamily.medium : tokens.fontFamily.regular,
                  fontSize: tokens.fontSize.sm,
                  fontWeight: active ? tokens.fontWeight.medium : tokens.fontWeight.regular,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function DiscoverySectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string | undefined;
  onAction?: (() => void) | undefined;
}): React.JSX.Element {
  const actionId = title.toLowerCase().replace(/\s+/g, '-');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.xl,
          fontWeight: tokens.fontWeight.bold,
        }}
      >
        {title}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          testID={`discovery-action-${actionId}`}
          onPress={onAction}
          hitSlop={8}
        >
          <Text
            style={{
              color: tokens.color.accent,
              fontFamily: tokens.fontFamily.medium,
              fontSize: tokens.fontSize.md,
              fontWeight: tokens.fontWeight.medium,
            }}
          >
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function SuggestedPersonCard({
  card,
  onPress,
}: {
  card: SuggestedCard;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={`suggested-card-${card.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={{
        width: 158,
        minHeight: 178,
        backgroundColor: tokens.color.surface,
        borderRadius: tokens.radius.lg,
        borderWidth: 1,
        borderColor: tokens.color.border,
        padding: tokens.spacing.md,
        alignItems: 'center',
        gap: tokens.spacing.xs,
        ...tokens.elevation.card,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Follow ${card.name}`}
        hitSlop={8}
        onPress={() => {}}
        style={{
          position: 'absolute',
          top: tokens.spacing.sm,
          right: tokens.spacing.sm,
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: tokens.color.surface,
          alignItems: 'center',
          justifyContent: 'center',
          ...tokens.elevation.card,
        }}
      >
        <Icon name="plus" size={21} color={tokens.color.accent} weight={2.2} />
      </Pressable>
      <Avatar url={card.imageUrl} name={card.name} size={64} />
      <Text
        numberOfLines={1}
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.md,
          fontWeight: tokens.fontWeight.bold,
          marginTop: tokens.spacing.sm,
        }}
      >
        {card.name}
      </Text>
      <Text
        numberOfLines={1}
        style={{
          color: tokens.color.textMuted,
          fontFamily: tokens.fontFamily.regular,
          fontSize: tokens.fontSize.xs,
        }}
      >
        @{card.username}
      </Text>
      <Text
        numberOfLines={2}
        style={{
          color: tokens.color.textMuted,
          fontFamily: tokens.fontFamily.regular,
          fontSize: tokens.fontSize.sm,
          lineHeight: 19,
          textAlign: 'center',
        }}
      >
        {card.bio}
      </Text>
      <Text
        numberOfLines={1}
        style={{
          color: tokens.color.textMuted,
          fontFamily: tokens.fontFamily.medium,
          fontSize: tokens.fontSize.xs,
          marginTop: 'auto',
        }}
      >
        {card.followers}
      </Text>
    </Pressable>
  );
}

function PickArtwork({ pick }: { pick: FypPick }): React.JSX.Element {
  if (pick.imageUrl) {
    return (
      <View style={{ width: 82, height: 82, borderRadius: tokens.radius.md, overflow: 'hidden' }}>
        <Image
          source={{ uri: pick.imageUrl }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
        {pick.coverText ? (
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              padding: tokens.spacing.xs,
              backgroundColor: tokens.color.scrim,
            }}
          >
            <Text
              numberOfLines={2}
              style={{
                color: tokens.color.onAccent,
                fontFamily: tokens.fontFamily.bold,
                fontSize: tokens.fontSize.xs,
                fontWeight: tokens.fontWeight.bold,
              }}
            >
              {pick.coverText}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View
      style={{
        width: 82,
        height: 82,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.color.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
        padding: tokens.spacing.sm,
      }}
    >
      <Text
        numberOfLines={3}
        style={{
          color: tokens.color.gold,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.md,
          fontWeight: tokens.fontWeight.bold,
          textAlign: 'center',
        }}
      >
        {pick.coverText ?? pick.title}
      </Text>
    </View>
  );
}

function FypPickCard({ pick, width }: { pick: FypPick; width: number }): React.JSX.Element {
  return (
    <Pressable
      testID={`fyp-pick-${pick.id}`}
      accessibilityRole="button"
      onPress={() => {}}
      style={{
        width,
        minHeight: 112,
        backgroundColor: tokens.color.surface,
        borderRadius: tokens.radius.lg,
        borderWidth: 1,
        borderColor: tokens.color.border,
        padding: tokens.spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.spacing.md,
        ...tokens.elevation.card,
      }}
    >
      <PickArtwork pick={pick} />
      <View style={{ flex: 1, minWidth: 0, gap: tokens.spacing.xs }}>
        <Text
          style={{
            color: tokens.color.accent,
            fontFamily: tokens.fontFamily.medium,
            fontSize: tokens.fontSize.xs,
            fontWeight: tokens.fontWeight.medium,
          }}
        >
          {pick.label}
        </Text>
        <Text
          numberOfLines={2}
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontSize: tokens.fontSize.md,
            fontWeight: tokens.fontWeight.bold,
            lineHeight: 20,
          }}
        >
          {pick.title}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: tokens.color.textMuted,
            fontFamily: tokens.fontFamily.regular,
            fontSize: tokens.fontSize.sm,
          }}
        >
          {pick.subtitle}
        </Text>
        {typeof pick.score === 'number' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}>
            <Text
              style={{
                color: tokens.color.text,
                fontFamily: tokens.fontFamily.medium,
                fontSize: tokens.fontSize.md,
                fontWeight: tokens.fontWeight.medium,
              }}
            >
              {pick.meta}
            </Text>
            <StarRating value={1} max={1} size={13} />
          </View>
        ) : (
          <Text
            style={{
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.regular,
              fontSize: tokens.fontSize.sm,
            }}
          >
            {pick.meta}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function RecentSearchChip({
  label,
  onPress,
  onRemove,
}: {
  label: string;
  onPress: () => void;
  onRemove: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={`recent-search-${label}`}
      accessibilityRole="button"
      onPress={onPress}
      style={{
        maxWidth: '48%',
        minHeight: 42,
        borderRadius: tokens.radius.pill,
        backgroundColor: tokens.color.surface,
        borderWidth: 1,
        borderColor: tokens.color.border,
        paddingLeft: tokens.spacing.md,
        paddingRight: tokens.spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.spacing.sm,
        ...tokens.elevation.card,
      }}
    >
      <Icon name="clock" size={17} color={tokens.color.textMuted} />
      <Text
        numberOfLines={1}
        style={{
          flexShrink: 1,
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.medium,
          fontSize: tokens.fontSize.sm,
          fontWeight: tokens.fontWeight.medium,
        }}
      >
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label}`}
        hitSlop={8}
        onPress={onRemove}
      >
        <Icon name="x" size={16} color={tokens.color.textMuted} />
      </Pressable>
    </Pressable>
  );
}

function DiscoveryLanding({
  activeTab,
  expandedPicks,
  expandedSuggested,
  pickWidth,
  recentSearches,
  onClearRecent,
  onTogglePicks,
  onToggleSuggested,
  onRemoveRecent,
  onRecentSearch,
  onSuggestedPress,
}: {
  activeTab: DiscoveryTab;
  expandedPicks: boolean;
  expandedSuggested: boolean;
  pickWidth: number;
  recentSearches: string[];
  onClearRecent: () => void;
  onTogglePicks: () => void;
  onToggleSuggested: () => void;
  onRemoveRecent: (index: number) => void;
  onRecentSearch: (label: string) => void;
  onSuggestedPress: (card: SuggestedCard) => void;
}): React.JSX.Element {
  const suggestedPeople = SUGGESTED_CARDS.filter((card) => card.id !== 'osteria');
  const suggestedPlaces = SUGGESTED_CARDS.filter((card) => card.id === 'osteria');
  const titlePicks = FYP_PICKS.filter((pick) => pick.kind === 'book' || pick.kind === 'title');
  const listPicks = FYP_PICKS.filter((pick) => pick.kind === 'list');
  const placePicks = FYP_PICKS.filter((pick) => pick.kind === 'place');
  const visibleSuggested = expandedSuggested ? SUGGESTED_CARDS : SUGGESTED_CARDS.slice(0, 2);
  const visiblePicks = expandedPicks ? FYP_PICKS : FYP_PICKS.slice(0, 4);

  function SuggestedRail({
    cards,
    title,
  }: {
    cards: SuggestedCard[];
    title: string;
  }): React.JSX.Element {
    return (
      <View style={{ gap: tokens.spacing.md }}>
        <DiscoverySectionHeader title={title} />
        <ScrollView
          testID="search-suggested"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: tokens.spacing.md, paddingRight: CONTENT_PADDING }}
        >
          {cards.map((card) => (
            <SuggestedPersonCard key={card.id} card={card} onPress={() => onSuggestedPress(card)} />
          ))}
        </ScrollView>
      </View>
    );
  }

  function PickGrid({ picks, title }: { picks: FypPick[]; title: string }): React.JSX.Element {
    return (
      <View style={{ gap: tokens.spacing.md }}>
        <DiscoverySectionHeader title={title} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: CARD_GAP }}>
          {picks.map((pick) => (
            <FypPickCard key={pick.id} pick={pick} width={pickWidth} />
          ))}
        </View>
      </View>
    );
  }

  if (activeTab === 'people') {
    return (
      <View testID="search-discovery" style={{ gap: tokens.spacing.xl }}>
        <View testID="search-discovery-people">
          <SuggestedRail cards={suggestedPeople} title="People to follow" />
        </View>
      </View>
    );
  }

  if (activeTab === 'titles') {
    return (
      <View testID="search-discovery" style={{ gap: tokens.spacing.xl }}>
        <View testID="search-discovery-titles">
          <PickGrid picks={titlePicks} title="Titles for you" />
        </View>
      </View>
    );
  }

  if (activeTab === 'lists') {
    return (
      <View testID="search-discovery" style={{ gap: tokens.spacing.xl }}>
        <View testID="search-discovery-lists">
          <PickGrid picks={listPicks} title="Lists to save" />
        </View>
      </View>
    );
  }

  if (activeTab === 'places') {
    return (
      <View testID="search-discovery" style={{ gap: tokens.spacing.xl }}>
        <View testID="search-discovery-places" style={{ gap: tokens.spacing.xl }}>
          <SuggestedRail cards={suggestedPlaces} title="Places people love" />
          <PickGrid picks={placePicks} title="Places for you" />
        </View>
      </View>
    );
  }

  return (
    <View testID="search-discovery" style={{ gap: tokens.spacing.xl }}>
      <View style={{ gap: tokens.spacing.md }}>
        <DiscoverySectionHeader
          title="Suggested for you"
          action={expandedSuggested ? 'Show less' : 'See all'}
          onAction={onToggleSuggested}
        />
        <ScrollView
          testID="search-suggested"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: tokens.spacing.md, paddingRight: CONTENT_PADDING }}
        >
          {visibleSuggested.map((card) => (
            <SuggestedPersonCard key={card.id} card={card} onPress={() => onSuggestedPress(card)} />
          ))}
        </ScrollView>
      </View>

      <View style={{ gap: tokens.spacing.md }}>
        <DiscoverySectionHeader
          title="FYP picks"
          action={expandedPicks ? 'Show less' : 'See all'}
          onAction={onTogglePicks}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: CARD_GAP }}>
          {visiblePicks.map((pick) => (
            <FypPickCard key={pick.id} pick={pick} width={pickWidth} />
          ))}
        </View>
      </View>

      <View style={{ gap: tokens.spacing.md }}>
        <DiscoverySectionHeader
          title="Recent searches"
          action={recentSearches.length > 0 ? 'Clear all' : undefined}
          onAction={onClearRecent}
        />
        {recentSearches.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
            {recentSearches.map((label, index) => (
              <RecentSearchChip
                key={label}
                label={label}
                onPress={() => onRecentSearch(label)}
                onRemove={() => onRemoveRecent(index)}
              />
            ))}
          </View>
        ) : (
          <Text
            testID="recent-searches-empty"
            style={{
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.regular,
              fontSize: tokens.fontSize.md,
            }}
          >
            No recent searches.
          </Text>
        )}
      </View>
    </View>
  );
}

function EmptySearchResults(): React.JSX.Element {
  return (
    <View
      testID="search-no-results"
      style={{
        alignItems: 'center',
        gap: tokens.spacing.sm,
        paddingVertical: tokens.spacing.xxl,
      }}
    >
      <Icon name="search" size={36} color={tokens.color.textMuted} />
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.lg,
          fontWeight: tokens.fontWeight.bold,
        }}
      >
        No matches yet
      </Text>
      <Text
        style={{
          color: tokens.color.textMuted,
          fontFamily: tokens.fontFamily.regular,
          fontSize: tokens.fontSize.md,
          textAlign: 'center',
        }}
      >
        Try a different person, list, title, or place.
      </Text>
    </View>
  );
}

export default function SearchTabScreen(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<DiscoveryTab>('for-you');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(INITIAL_RECENT_SEARCHES);
  const [expandedSuggested, setExpandedSuggested] = useState(false);
  const [expandedPicks, setExpandedPicks] = useState(false);

  useEffect(() => {
    const next = query.trim();
    if (next === debounced) return undefined;
    const handle = setTimeout(() => setDebounced(next), DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [debounced, query]);

  const backendTab = backendTabFor(tab);
  const longEnough = isSearchQueryLongEnough(debounced);
  const ready = Boolean(session) && longEnough;
  const pickWidth = Math.max(154, (width - CONTENT_PADDING * 2 - CARD_GAP) / 2);

  const topQuery = useQuery({
    queryKey: ['search', 'top', debounced],
    enabled: ready && backendTab === 'top',
    queryFn: () => searchTop(token, debounced),
  });

  const listTab = backendTab === 'top' ? null : backendTab;
  const listQuery = useQuery({
    queryKey: ['search', backendTab, debounced],
    enabled: ready && listTab !== null,
    queryFn: () => searchTab(token, listTab as Exclude<SearchTab, 'top'>, debounced),
  });

  const canFallBack = backendTab === 'titles' || backendTab === 'places';
  const sparse = canFallBack && (listQuery.data?.sparse ?? false);
  const externalQuery = useQuery({
    queryKey: ['search-external', backendTab, debounced],
    enabled: ready && sparse,
    queryFn: () => searchExternal(token, backendTab as 'titles' | 'places', debounced),
  });

  function onPerson(p: PersonResult): void {
    router.push(profileHref(p.username));
  }
  function onList(r: RankingResult): void {
    router.push(listHref(r.id));
  }
  function onItem(i: SearchItemResult): void {
    router.push(
      rateHref({
        itemId: i.id,
        itemTitle: i.title,
        itemCategory: i.category,
        itemSubtitle: i.subtitle,
      }),
    );
  }
  async function onExternal(e: ExternalItemResult): Promise<void> {
    try {
      const item = await importExternalItem(token, {
        provider: e.provider,
        externalId: e.externalId,
        category: e.category,
      });
      router.push(
        rateHref({
          itemId: item.id,
          itemTitle: item.title,
          itemCategory: item.category,
          itemSubtitle: item.subtitle,
        }),
      );
    } catch {
      // Best-effort import; if it fails the user can retry or create custom.
    }
  }

  const rowHandlers = {
    onPerson,
    onList,
    onItem,
    onExternal: (e: ExternalItemResult) => void onExternal(e),
  };

  const topSections = topQuery.data?.sections;
  const topEmpty =
    backendTab === 'top' &&
    !topQuery.isLoading &&
    (topSections?.people.length ?? 0) === 0 &&
    (topSections?.lists.length ?? 0) === 0 &&
    (topSections?.titles.length ?? 0) === 0;
  const listEmpty =
    backendTab !== 'top' && !listQuery.isLoading && (listQuery.data?.results.length ?? 0) === 0;

  return (
    <View style={{ flex: 1, backgroundColor: tokens.color.background }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + tokens.spacing.lg,
          paddingHorizontal: CONTENT_PADDING,
          paddingBottom: insets.bottom + 112,
          gap: tokens.spacing.xl,
        }}
      >
        <Header query={query} onQueryChange={setQuery} />
        <CategoryTabs value={tab} onChange={setTab} />

        {!longEnough ? (
          <DiscoveryLanding
            activeTab={tab}
            expandedPicks={expandedPicks}
            expandedSuggested={expandedSuggested}
            pickWidth={pickWidth}
            recentSearches={recentSearches}
            onClearRecent={() => setRecentSearches([])}
            onTogglePicks={() => setExpandedPicks((current) => !current)}
            onToggleSuggested={() => setExpandedSuggested((current) => !current)}
            onRemoveRecent={(index) =>
              setRecentSearches((current) => current.filter((_, i) => i !== index))
            }
            onRecentSearch={(label) => setQuery(label)}
            onSuggestedPress={(card) => router.push(profileHref(card.username))}
          />
        ) : backendTab === 'top' ? (
          <View testID="search-top" style={{ gap: tokens.spacing.md }}>
            {topQuery.isLoading ? <ActivityIndicator color={tokens.color.accent} /> : null}
            {(topSections?.people.length ?? 0) > 0 ? (
              <View testID="search-section-people" style={{ gap: tokens.spacing.sm }}>
                <SectionHeader label="People" onSeeAll={() => setTab('people')} />
                {topSections?.people.map((p) => (
                  <SearchResultRow key={p.id} result={p} {...rowHandlers} />
                ))}
              </View>
            ) : null}
            {(topSections?.lists.length ?? 0) > 0 ? (
              <View testID="search-section-lists" style={{ gap: tokens.spacing.sm }}>
                <SectionHeader label="Lists" onSeeAll={() => setTab('lists')} />
                {topSections?.lists.map((r) => (
                  <SearchResultRow key={r.id} result={r} {...rowHandlers} />
                ))}
              </View>
            ) : null}
            {(topSections?.titles.length ?? 0) > 0 ? (
              <View testID="search-section-titles" style={{ gap: tokens.spacing.sm }}>
                <SectionHeader label="Titles" onSeeAll={() => setTab('titles')} />
                {topSections?.titles.map((i) => (
                  <SearchResultRow key={i.id} result={i} {...rowHandlers} />
                ))}
              </View>
            ) : null}
            {topEmpty ? <EmptySearchResults /> : null}
          </View>
        ) : (
          <View testID="search-results" style={{ gap: tokens.spacing.sm }}>
            {listQuery.isLoading ? <ActivityIndicator color={tokens.color.accent} /> : null}
            {(listQuery.data?.results ?? []).map((r, idx) => (
              <SearchResultRow key={`local-${idx}`} result={r} {...rowHandlers} />
            ))}
            {sparse ? (
              <View testID="search-external-section" style={{ gap: tokens.spacing.sm }}>
                <SectionHeader label="From the web" />
                {(externalQuery.data?.results ?? []).map((r, idx) => (
                  <SearchResultRow key={`ext-${idx}`} result={r} {...rowHandlers} />
                ))}
              </View>
            ) : null}
            {listEmpty ? <EmptySearchResults /> : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
