// Search (project I1–I5). Exactly five tabs — Top / People / Lists / Titles /
// Places (no extra chips) — with a debounced query. Top is sectioned People-first
// (I2). Titles/Places render local results immediately and append a non-blocking
// "From the web" external section when the server signals `sparse` (I4). Taps:
// person → minimal profile, list → Phase 7 stub, title/place → rate pre-filled,
// external → import (Phase 3) then rate. `search_executed` is emitted server-side.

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
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { importExternalItem, searchExternal, searchTab, searchTop } from '../../src/api/search';
import { useSession } from '../../src/auth/useSession';
import { SearchResultRow, SectionHeader } from '../../src/components/SearchResults';
import { listHref, profileHref, rateHref } from '../../src/routes';
import { Icon, IconButton, SegmentedTabs, TextField } from '../../src/ui';

const TABS: ReadonlyArray<{ key: SearchTab; label: string }> = [
  { key: 'top', label: 'Top' },
  { key: 'people', label: 'People' },
  { key: 'lists', label: 'Lists' },
  { key: 'titles', label: 'Titles' },
  { key: 'places', label: 'Places' },
];

const DEBOUNCE_MS = 300;

export default function SearchTabScreen(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const [tab, setTab] = useState<SearchTab>('top');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [query]);

  const longEnough = isSearchQueryLongEnough(debounced);
  const ready = Boolean(session) && longEnough;

  const topQuery = useQuery({
    queryKey: ['search', 'top', debounced],
    enabled: ready && tab === 'top',
    queryFn: () => searchTop(token, debounced),
  });

  const listTab = tab === 'top' ? null : (tab as Exclude<SearchTab, 'top'>);
  const listQuery = useQuery({
    queryKey: ['search', tab, debounced],
    enabled: ready && listTab !== null,
    queryFn: () => searchTab(token, listTab as Exclude<SearchTab, 'top'>, debounced),
  });

  // The non-blocking external second pass — fires ONLY when the local results are
  // sparse for Titles/Places; the local list above has already rendered (I4).
  const canFallBack = tab === 'titles' || tab === 'places';
  const sparse = canFallBack && (listQuery.data?.sparse ?? false);
  const externalQuery = useQuery({
    queryKey: ['search-external', tab, debounced],
    enabled: ready && sparse,
    queryFn: () => searchExternal(token, tab as 'titles' | 'places', debounced),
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
      // best-effort import; if it fails the user can retry or create-custom.
    }
  }

  const rowHandlers = {
    onPerson,
    onList,
    onItem,
    onExternal: (e: ExternalItemResult) => void onExternal(e),
  };

  return (
    <View style={{ flex: 1, backgroundColor: tokens.color.background }}>
      <View
        style={{
          paddingHorizontal: tokens.spacing.md,
          paddingTop: tokens.spacing.md,
          paddingBottom: tokens.spacing.sm,
          gap: tokens.spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: tokens.color.divider,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <TextField
              testID="search-input"
              icon="search"
              value={query}
              onChangeText={setQuery}
              placeholder="Search people, titles, lists..."
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <IconButton
            name="filter"
            accessibilityLabel="Filter search"
            onPress={() => {
              // Filter controls are a visual affordance until advanced filters ship.
            }}
          />
        </View>
        <SegmentedTabs segments={TABS} value={tab} onChange={setTab} testIDPrefix="search-tab" />
      </View>

      {!longEnough ? (
        <View
          testID="search-empty"
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: tokens.spacing.md,
            padding: tokens.spacing.xl,
          }}
        >
          <View
            style={{
              width: 112,
              height: 112,
              borderRadius: tokens.radius.xl,
              backgroundColor: tokens.color.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="search" size={48} color={tokens.color.accent} />
          </View>
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.semibold,
              fontSize: tokens.fontSize.lg,
              fontWeight: tokens.fontWeight.semibold,
              textAlign: 'center',
            }}
          >
            Find something great
          </Text>
          <Text
            style={{
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.regular,
              fontSize: tokens.fontSize.md,
              textAlign: 'center',
              lineHeight: 22,
            }}
          >
            Search people, lists, titles, and places.
          </Text>
        </View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: tokens.spacing.md, gap: tokens.spacing.md }}
        >
          {tab === 'top' ? (
            <View testID="search-top" style={{ gap: tokens.spacing.md }}>
              {topQuery.isLoading ? <ActivityIndicator color={tokens.color.accent} /> : null}
              {(topQuery.data?.sections.people.length ?? 0) > 0 ? (
                <View testID="search-section-people" style={{ gap: tokens.spacing.sm }}>
                  <SectionHeader label="People" onSeeAll={() => setTab('people')} />
                  {topQuery.data?.sections.people.map((p) => (
                    <SearchResultRow key={p.id} result={p} {...rowHandlers} />
                  ))}
                </View>
              ) : null}
              {(topQuery.data?.sections.lists.length ?? 0) > 0 ? (
                <View testID="search-section-lists" style={{ gap: tokens.spacing.sm }}>
                  <SectionHeader label="Lists" onSeeAll={() => setTab('lists')} />
                  {topQuery.data?.sections.lists.map((r) => (
                    <SearchResultRow key={r.id} result={r} {...rowHandlers} />
                  ))}
                </View>
              ) : null}
              {(topQuery.data?.sections.titles.length ?? 0) > 0 ? (
                <View testID="search-section-titles" style={{ gap: tokens.spacing.sm }}>
                  <SectionHeader label="Titles" onSeeAll={() => setTab('titles')} />
                  {topQuery.data?.sections.titles.map((i) => (
                    <SearchResultRow key={i.id} result={i} {...rowHandlers} />
                  ))}
                </View>
              ) : null}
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
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}
