// Lists Hub (project H5/H7). Exactly four tabs — Featured / Following / Trending
// / Friends (no extra chips) — each a `can_view`-scoped query. The editorial
// **Featured by Legible** rail renders above the algorithmic Featured list (only
// on the Featured tab). Empty-state-safe. Tapping a card opens List Detail.

import type { ListsHubTab, RankingSummary } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { getListsHub } from '../../src/api/rankings';
import { useSession } from '../../src/auth/useSession';
import { ListCard } from '../../src/components/ListCard';
import { listHref } from '../../src/routes';
import { Icon, SectionHeader, SegmentedTabs, TextField } from '../../src/ui';

const TABS: ReadonlyArray<{ key: ListsHubTab; label: string }> = [
  { key: 'featured', label: 'Featured' },
  { key: 'following', label: 'Following' },
  { key: 'trending', label: 'Trending' },
  { key: 'friends', label: 'Friends' },
];

export default function ListsTab(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const [tab, setTab] = useState<ListsHubTab>('featured');
  const [query, setQuery] = useState('');

  const hub = useQuery({
    queryKey: ['lists-hub', tab],
    enabled: Boolean(session),
    queryFn: () => getListsHub(token, tab),
  });

  const term = query.trim().toLowerCase();
  const allLists = hub.data?.lists ?? [];
  const allRail = hub.data?.featuredByLegible ?? [];
  const lists = term ? allLists.filter((r) => r.title.toLowerCase().includes(term)) : allLists;
  const rail = term ? allRail.filter((r) => r.title.toLowerCase().includes(term)) : allRail;

  function openList(id: string): void {
    router.push(listHref(id));
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.color.background }}>
      <View
        style={{
          padding: tokens.spacing.md,
          gap: tokens.spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: tokens.color.divider,
        }}
      >
        <Text
          style={{
            color: tokens.color.text,
            fontSize: tokens.fontSize.xl,
            fontFamily: tokens.fontFamily.bold,
            fontWeight: tokens.fontWeight.bold,
          }}
        >
          Lists
        </Text>
        <TextField
          testID="lists-search"
          icon="search"
          value={query}
          onChangeText={setQuery}
          placeholder="Search lists..."
          autoCapitalize="none"
          autoCorrect={false}
        />
        <SegmentedTabs segments={TABS} value={tab} onChange={setTab} testIDPrefix="hub-tab" />
      </View>

      <ScrollView contentContainerStyle={{ padding: tokens.spacing.md, gap: tokens.spacing.md }}>
        {/* Editorial Featured-by-Legible rail, above algorithmic Featured (H7). */}
        {tab === 'featured' && rail.length > 0 ? (
          <View testID="hub-featured-rail" style={{ gap: tokens.spacing.sm }}>
            <SectionHeader title="Featured by Legible" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: tokens.spacing.sm }}
            >
              {rail.map((r: RankingSummary) => (
                <View key={r.id} style={{ width: 260 }}>
                  <ListCard summary={r} onPress={() => openList(r.id)} />
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View testID="hub-list" style={{ gap: tokens.spacing.sm }}>
          {hub.isLoading ? <ActivityIndicator color={tokens.color.accent} /> : null}
          {!hub.isLoading && lists.length === 0 ? (
            <View
              testID="hub-empty"
              style={{
                alignItems: 'center',
                padding: tokens.spacing.xl,
                gap: tokens.spacing.sm,
              }}
            >
              <Icon name="lists" size={34} color={tokens.color.accent} />
              <Text style={{ color: tokens.color.textMuted, textAlign: 'center' }}>
                No lists here yet.
              </Text>
            </View>
          ) : null}
          {lists.map((r: RankingSummary) => (
            <ListCard key={r.id} summary={r} onPress={() => openList(r.id)} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
