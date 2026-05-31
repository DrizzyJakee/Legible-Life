// The `+` tab: item search → rate. Reuses the Phase 3 `items` search (trigram
// over the local catalog); tapping a result opens the rate-compose screen with
// the item pre-filled (project P5p). Full five-tab Search (incl. external
// fallback) is Phase 6; this is the minimal rate-flow entry.

import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { searchItems } from '../../src/api/items';
import { useSession } from '../../src/auth/useSession';
import { ScreenContainer } from '../../src/components/forms';
import { createPickerHref, listNewHref, rateHref } from '../../src/routes';
import { Card, Icon, TextField } from '../../src/ui';

function ViewIcon({ name }: { name: 'star' | 'lists' | 'camera' }): React.JSX.Element {
  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: tokens.radius.pill,
        backgroundColor: tokens.color.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={22} color={tokens.color.accent} />
    </View>
  );
}

export default function PlusTab(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const [q, setQ] = useState('');
  const query = q.trim();

  const search = useQuery({
    queryKey: ['item-search', query],
    enabled: Boolean(session) && query.length >= 2,
    queryFn: () => searchItems(token, query),
  });
  const results = search.data ?? [];

  return (
    <ScreenContainer>
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.xxl,
          fontWeight: tokens.fontWeight.bold,
        }}
      >
        Create what matters
      </Text>
      <Text style={{ color: tokens.color.textMuted, lineHeight: 22 }}>
        Rate, review, and share the things you love with the people you trust.
      </Text>
      <Card
        testID="create-rate-option"
        onPress={() => router.push(createPickerHref('rate'))}
        style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}
      >
        <ViewIcon name="star" />
        <Text style={{ flex: 1, color: tokens.color.text, fontFamily: tokens.fontFamily.semibold }}>
          Rate Something
        </Text>
        <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
      </Card>
      <Card
        testID="create-list-option"
        onPress={() => router.push(listNewHref())}
        style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}
      >
        <ViewIcon name="lists" />
        <Text style={{ flex: 1, color: tokens.color.text, fontFamily: tokens.fontFamily.semibold }}>
          Create a List
        </Text>
        <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
      </Card>
      <Card
        testID="create-photo-option"
        onPress={() => router.push(createPickerHref('photo'))}
        style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}
      >
        <ViewIcon name="camera" />
        <Text style={{ flex: 1, color: tokens.color.text, fontFamily: tokens.fontFamily.semibold }}>
          Add a Photo Memory
        </Text>
        <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
      </Card>
      <TextField
        icon="search"
        placeholder="Search movies, shows, albums, books..."
        value={q}
        onChangeText={setQ}
        testID="item-search-input"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {results.map((item) => (
        <Pressable
          key={item.id}
          testID={`item-${item.id}`}
          accessibilityRole="button"
          onPress={() =>
            router.push(
              rateHref({
                itemId: item.id,
                itemTitle: item.title,
                itemCategory: item.category,
                itemSubtitle: item.subtitle,
              }),
            )
          }
          style={{
            paddingVertical: tokens.spacing.sm,
            borderBottomWidth: 1,
            borderBottomColor: tokens.color.border,
          }}
        >
          <Text style={{ color: tokens.color.text, fontWeight: tokens.fontWeight.medium }}>
            {item.title}
          </Text>
          {item.subtitle ? (
            <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
              {item.subtitle}
            </Text>
          ) : null}
        </Pressable>
      ))}
      {query.length >= 2 && results.length === 0 && !search.isLoading ? (
        <Text testID="item-search-empty" style={{ color: tokens.color.textMuted }}>
          No matches yet. (Custom-item creation + full search land in Phase 6.)
        </Text>
      ) : null}
    </ScreenContainer>
  );
}
