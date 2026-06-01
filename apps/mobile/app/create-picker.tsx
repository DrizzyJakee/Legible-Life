import type { ItemSearchResult } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { searchItems } from '../src/api/items';
import { useSession } from '../src/auth/useSession';
import { ScreenContainer } from '../src/components/forms';
import { rateHref, type CreatePickerMode } from '../src/routes';
import { Card, Icon, IconButton, TextField } from '../src/ui';

export default function CreatePickerScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ mode?: string; q?: string }>();
  const mode: CreatePickerMode = params.mode === 'photo' ? 'photo' : 'rate';
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const trimmed = query.trim();

  const search = useQuery({
    queryKey: ['create-picker-search', mode, trimmed],
    enabled: Boolean(session) && trimmed.length >= 2,
    queryFn: () => searchItems(token, trimmed),
  });
  const results = search.data ?? [];

  function selectItem(item: ItemSearchResult): void {
    router.push(
      rateHref({
        itemId: item.id,
        itemTitle: item.title,
        itemCategory: item.category,
        itemSubtitle: item.subtitle,
        itemImageUrl: item.imageUrl,
        startPhoto: mode === 'photo',
      }),
    );
  }

  return (
    <ScreenContainer safeTop>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-left" accessibilityLabel="Back" onPress={() => router.back()} />
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontSize: tokens.fontSize.lg,
            fontWeight: tokens.fontWeight.bold,
          }}
        >
          {mode === 'photo' ? 'Add a photo memory' : 'Rate something'}
        </Text>
        <View style={{ width: 32 }} />
      </View>

      <TextField
        testID="create-picker-search"
        icon="search"
        placeholder="Search movies, shows, albums, books..."
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
      />

      {trimmed.length < 2 ? (
        <View
          testID="create-picker-empty"
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: tokens.spacing.md,
            paddingVertical: tokens.spacing.xl,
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
            <Icon
              name={mode === 'photo' ? 'camera' : 'search'}
              size={46}
              color={tokens.color.accent}
            />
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
        </View>
      ) : null}

      {results.length > 0 ? (
        <View testID="create-picker-results" style={{ gap: tokens.spacing.sm }}>
          {results.map((item) => (
            <Card
              key={item.id}
              testID={`create-picker-item-${item.id}`}
              onPress={() => selectItem(item)}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: tokens.radius.md,
                    backgroundColor: tokens.color.accentSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon
                    name={mode === 'photo' ? 'camera' : 'star'}
                    size={22}
                    color={tokens.color.accent}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      color: tokens.color.text,
                      fontFamily: tokens.fontFamily.semibold,
                      fontWeight: tokens.fontWeight.semibold,
                    }}
                  >
                    {item.title}
                  </Text>
                  {item.subtitle ? (
                    <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
                      {item.subtitle}
                    </Text>
                  ) : null}
                </View>
                <Icon name="chevron-right" size={18} color={tokens.color.textMuted} />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {trimmed.length >= 2 && results.length === 0 && !search.isLoading ? (
        <Text testID="create-picker-no-results" style={{ color: tokens.color.textMuted }}>
          No matches yet.
        </Text>
      ) : null}
    </ScreenContainer>
  );
}
