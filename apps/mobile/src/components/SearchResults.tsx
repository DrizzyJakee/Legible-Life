// Search result rows (project I1/I2). One row component per `SearchResult`
// variant + a dispatcher. Text-forward + Legible-themed; each row is a Pressable
// with a stable testID. Text nodes are single strings (RNTL split-text-node
// gotcha — KNOWN_GOTCHAS).

import type {
  ExternalItemResult,
  PersonResult,
  RankingResult,
  SearchItemResult,
  SearchResult,
} from '@legible/types';
import { tokens } from '@legible/ui';
import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

import { Avatar, Card, Icon, ScoreBadge } from '../ui';

const THUMB = 54;

function Title({ children }: { children: string }): React.JSX.Element {
  return (
    <Text
      numberOfLines={1}
      style={{
        color: tokens.color.text,
        fontFamily: tokens.fontFamily.semibold,
        fontWeight: tokens.fontWeight.semibold,
      }}
    >
      {children}
    </Text>
  );
}

function Sub({ children, lines = 1 }: { children: string; lines?: number }): React.JSX.Element {
  return (
    <Text
      numberOfLines={lines}
      style={{
        color: tokens.color.textMuted,
        fontFamily: tokens.fontFamily.regular,
        fontSize: tokens.fontSize.sm,
      }}
    >
      {children}
    </Text>
  );
}

function TypeLabel({ children }: { children: string }): React.JSX.Element {
  return (
    <Text
      style={{
        color: tokens.color.accent,
        fontFamily: tokens.fontFamily.semibold,
        fontSize: tokens.fontSize.xs,
        fontWeight: tokens.fontWeight.semibold,
        textTransform: 'capitalize',
      }}
    >
      {children}
    </Text>
  );
}

function Thumbnail({
  url,
  icon,
}: {
  url?: string | undefined;
  icon: 'lists' | 'movie' | 'restaurant' | 'book' | 'album' | 'search';
}): React.JSX.Element {
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: THUMB, height: THUMB, borderRadius: tokens.radius.md }}
        contentFit="cover"
      />
    );
  }
  return (
    <View
      style={{
        width: THUMB,
        height: THUMB,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.color.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={24} color={tokens.color.accent} />
    </View>
  );
}

function categoryIcon(
  category: SearchItemResult['category'],
): 'movie' | 'restaurant' | 'book' | 'album' | 'search' {
  switch (category) {
    case 'movie':
    case 'show':
      return 'movie';
    case 'restaurant':
    case 'bar':
      return 'restaurant';
    case 'book':
      return 'book';
    case 'album':
      return 'album';
    default:
      return 'search';
  }
}

export function PersonRow({
  person,
  onPress,
}: {
  person: PersonResult;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Card
      testID={`search-person-${person.id}`}
      onPress={onPress}
      style={{ padding: tokens.spacing.sm }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}>
        <Avatar url={person.avatarUrl} name={person.displayName} size={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <TypeLabel>Person</TypeLabel>
          <Title>{person.displayName}</Title>
          <Sub>{`@${person.username}`}</Sub>
        </View>
        <View
          style={{
            borderWidth: 1,
            borderColor: tokens.color.buttonSecondaryBorder,
            borderRadius: tokens.radius.md,
            paddingHorizontal: tokens.spacing.md,
            paddingVertical: tokens.spacing.sm,
          }}
        >
          <Text
            style={{
              color: tokens.color.accent,
              fontFamily: tokens.fontFamily.semibold,
              fontSize: tokens.fontSize.sm,
            }}
          >
            Follow
          </Text>
        </View>
      </View>
    </Card>
  );
}

export function ListRow({
  ranking,
  onPress,
}: {
  ranking: RankingResult;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Card
      testID={`search-list-${ranking.id}`}
      onPress={onPress}
      style={{ padding: tokens.spacing.sm }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}>
        <Thumbnail url={ranking.previewItems[0]?.imageUrl} icon="lists" />
        <View style={{ flex: 1, gap: 2 }}>
          <TypeLabel>List</TypeLabel>
          <Title>{ranking.title}</Title>
          <Sub>{`by ${ranking.creator.displayName}`}</Sub>
        </View>
        <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
      </View>
    </Card>
  );
}

export function ItemRow({
  item,
  onPress,
}: {
  item: SearchItemResult;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Card
      testID={`search-item-${item.id}`}
      onPress={onPress}
      style={{ padding: tokens.spacing.sm }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}>
        <Thumbnail url={item.imageUrl} icon={categoryIcon(item.category)} />
        <View style={{ flex: 1, gap: 2 }}>
          <TypeLabel>{item.category}</TypeLabel>
          <Title>{item.title}</Title>
          <Sub>{item.subtitle ?? 'Local result'}</Sub>
        </View>
        {typeof item.score === 'number' ? (
          <ScoreBadge value={item.score} label="Match" size={tokens.fontSize.lg} />
        ) : (
          <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
        )}
      </View>
    </Card>
  );
}

export function ExternalItemRow({
  result,
  onPress,
}: {
  result: ExternalItemResult;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Card
      testID={`search-external-${result.provider}-${result.externalId}`}
      onPress={onPress}
      style={{ padding: tokens.spacing.sm }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}>
        <Thumbnail url={result.imageUrl} icon={categoryIcon(result.category)} />
        <View style={{ flex: 1, gap: 2 }}>
          <TypeLabel>{result.category}</TypeLabel>
          <Title>{result.title}</Title>
          <Sub>
            {result.subtitle
              ? `${result.subtitle} · ${result.provider}`
              : `From the web · ${result.provider}`}
          </Sub>
        </View>
        <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
      </View>
    </Card>
  );
}

/** Dispatch a `SearchResult` to its row, wiring the per-variant tap handler. */
export function SearchResultRow({
  result,
  onPerson,
  onList,
  onItem,
  onExternal,
}: {
  result: SearchResult;
  onPerson: (p: PersonResult) => void;
  onList: (r: RankingResult) => void;
  onItem: (i: SearchItemResult) => void;
  onExternal: (e: ExternalItemResult) => void;
}): React.JSX.Element | null {
  switch (result.type) {
    case 'person':
      return <PersonRow person={result} onPress={() => onPerson(result)} />;
    case 'ranking':
      return <ListRow ranking={result} onPress={() => onList(result)} />;
    case 'item':
      return <ItemRow item={result} onPress={() => onItem(result)} />;
    case 'external_item':
      return <ExternalItemRow result={result} onPress={() => onExternal(result)} />;
    default:
      return null;
  }
}

/** A small section header with an optional "See all" affordance (Top tab). */
export function SectionHeader({
  label,
  onSeeAll,
  testID,
}: {
  label: string;
  onSeeAll?: () => void;
  testID?: string;
}): React.JSX.Element {
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: tokens.spacing.sm,
      }}
    >
      <Text style={{ color: tokens.color.text, fontWeight: tokens.fontWeight.semibold }}>
        {label}
      </Text>
      {onSeeAll ? (
        <Pressable testID={`search-seeall-${label.toLowerCase()}`} onPress={onSeeAll}>
          <Text style={{ color: tokens.color.accent, fontSize: tokens.fontSize.sm }}>See all</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
