// The five Top-5 cards (project J2): Movies / Albums / Books / Restaurants /
// Date Spots. The owner gets an inline curate/reorder editor (pick via item
// search, up/down, remove, save → PATCH /me/top5); a visitor sees them
// read-only. An uncurated surface shows the server's highest-rated fallback.

import type { SearchItemResult, Top5Card, Top5Item, Top5Surface } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { updateTop5 } from '../api/profile';
import { searchTab } from '../api/search';
import { Button, Card, Icon, StarRating, TextField } from '../ui';

const SURFACE_TAB: Record<Top5Surface, 'titles' | 'places'> = {
  movies: 'titles',
  albums: 'titles',
  books: 'titles',
  restaurants: 'places',
  date_spots: 'places',
};
const SURFACE_CATEGORIES: Record<Top5Surface, string[]> = {
  movies: ['movie'],
  albums: ['album'],
  books: ['book'],
  restaurants: ['restaurant'],
  date_spots: ['bar', 'restaurant'],
};

interface Pick {
  itemId: string;
  title: string;
  imageUrl?: string;
  category: string;
}

function toPick(i: Top5Item): Pick {
  return {
    itemId: i.itemId,
    title: i.title,
    ...(i.imageUrl ? { imageUrl: i.imageUrl } : {}),
    category: i.category,
  };
}

function Thumb({ url }: { url: string | undefined }): React.JSX.Element {
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: 40, height: 40, borderRadius: tokens.radius.md }}
      />
    );
  }
  return (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.color.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name="star" size={18} color={tokens.color.accent} />
    </View>
  );
}

function Top5CardView({
  surface,
  label,
  items,
  isOwner,
  token,
  onSaved,
}: {
  surface: Top5Surface;
  label: string;
  items: Top5Item[];
  isOwner: boolean;
  token: string;
  onSaved: () => void;
}): React.JSX.Element {
  const [editing, setEditing] = useState(false);
  const [picks, setPicks] = useState<Pick[]>(items.map(toPick));
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  const results = useQuery({
    queryKey: ['top5-search', surface, query],
    enabled: editing && query.trim().length >= 2,
    queryFn: () => searchTab(token, SURFACE_TAB[surface], query.trim()),
  });

  function startEditing(): void {
    setPicks(items.map(toPick));
    setQuery('');
    setEditing(true);
  }

  function move(index: number, delta: number): void {
    const next = [...picks];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target] as Pick, next[index] as Pick];
    setPicks(next);
  }

  function remove(itemId: string): void {
    setPicks(picks.filter((p) => p.itemId !== itemId));
  }

  function add(r: SearchItemResult): void {
    if (picks.length >= 5 || picks.some((p) => p.itemId === r.id)) return;
    setPicks([
      ...picks,
      {
        itemId: r.id,
        title: r.title,
        ...(r.imageUrl ? { imageUrl: r.imageUrl } : {}),
        category: r.category,
      },
    ]);
  }

  async function save(): Promise<void> {
    setSaving(true);
    try {
      await updateTop5(token, { surface, itemIds: picks.map((p) => p.itemId) });
      setEditing(false);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  const addable = ((results.data?.results ?? []) as { type: string }[]).filter(
    (r): r is SearchItemResult =>
      r.type === 'item' &&
      SURFACE_CATEGORIES[surface].includes((r as SearchItemResult).category) &&
      !picks.some((p) => p.itemId === (r as SearchItemResult).id),
  );

  return (
    <Card
      testID={`top5-card-${surface}`}
      style={{
        gap: tokens.spacing.sm,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontWeight: tokens.fontWeight.bold,
          }}
        >
          {`Top 5 ${label}`}
        </Text>
        {isOwner ? (
          <Pressable
            testID={editing ? `top5-cancel-${surface}` : `top5-edit-${surface}`}
            accessibilityRole="button"
            onPress={() => (editing ? setEditing(false) : startEditing())}
          >
            <Text
              style={{
                color: tokens.color.accent,
                fontFamily: tokens.fontFamily.semibold,
                fontSize: tokens.fontSize.sm,
              }}
            >
              {editing ? 'Cancel' : 'Edit'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {!editing ? (
        items.length === 0 ? (
          <Text
            testID={`top5-empty-${surface}`}
            style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}
          >
            No picks yet.
          </Text>
        ) : (
          items.map((it) => (
            <View
              key={it.itemId}
              testID={`top5-item-${surface}-${it.itemId}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}
            >
              <Text style={{ color: tokens.color.textMuted, width: 16 }}>{it.position}</Text>
              <Thumb url={it.imageUrl} />
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: tokens.color.text,
                  fontFamily: tokens.fontFamily.medium,
                }}
              >
                {it.title}
              </Text>
              {it.ratingValue != null ? (
                <StarRating value={it.ratingValue} size={14} showValue />
              ) : null}
            </View>
          ))
        )
      ) : (
        <View style={{ gap: tokens.spacing.sm }}>
          {picks.map((p, i) => (
            <View
              key={p.itemId}
              testID={`top5-pick-${surface}-${p.itemId}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}
            >
              <Thumb url={p.imageUrl} />
              <Text numberOfLines={1} style={{ flex: 1, color: tokens.color.text }}>
                {p.title}
              </Text>
              <Pressable testID={`top5-up-${surface}-${p.itemId}`} onPress={() => move(i, -1)}>
                <Text style={{ color: tokens.color.textMuted, paddingHorizontal: 4 }}>Up</Text>
              </Pressable>
              <Pressable testID={`top5-down-${surface}-${p.itemId}`} onPress={() => move(i, 1)}>
                <Text style={{ color: tokens.color.textMuted, paddingHorizontal: 4 }}>Down</Text>
              </Pressable>
              <Pressable
                testID={`top5-remove-${surface}-${p.itemId}`}
                onPress={() => remove(p.itemId)}
              >
                <Text style={{ color: tokens.color.accentDark, paddingHorizontal: 4 }}>Remove</Text>
              </Pressable>
            </View>
          ))}
          {picks.length < 5 ? (
            <TextField
              testID={`top5-search-${surface}`}
              icon="search"
              placeholder={`Search ${label.toLowerCase()} to add...`}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
          ) : null}
          {addable.map((r) => (
            <Pressable
              key={r.id}
              testID={`top5-add-${r.id}`}
              accessibilityRole="button"
              onPress={() => add(r)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}
            >
              <Thumb url={r.imageUrl} />
              <Text style={{ flex: 1, color: tokens.color.text }}>{r.title}</Text>
              <Text style={{ color: tokens.color.accent }}>Add</Text>
            </Pressable>
          ))}
          <Button
            testID={`top5-save-${surface}`}
            disabled={saving}
            onPress={() => void save()}
            label={saving ? 'Saving...' : 'Save Top 5'}
          />
        </View>
      )}
    </Card>
  );
}

export function Top5Cards({
  top5,
  isOwner,
  token,
  onSaved,
}: {
  top5: Top5Card[];
  isOwner: boolean;
  token: string;
  onSaved: () => void;
}): React.JSX.Element {
  return (
    <View testID="top5-cards" style={{ gap: tokens.spacing.md }}>
      {top5.map((card) => (
        <Top5CardView
          key={card.surface}
          surface={card.surface}
          label={card.label}
          items={card.items}
          isOwner={isOwner}
          token={token}
          onSaved={onSaved}
        />
      ))}
    </View>
  );
}
