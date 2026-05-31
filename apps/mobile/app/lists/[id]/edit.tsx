// Edit a ranking (project H1/H2 / P7q). Owner-only (the server enforces 403).
// Edits title / description / category / visibility and reorders existing items
// (up/down). Item add/remove on a published list is deferred (no DELETE-item
// endpoint); create is the full item-building flow. Save → PATCH /rankings/:id
// (+ PATCH /reorder when the order changed).

import type { Category, Visibility } from '@legible/types';
import { CATEGORY_VALUES, VISIBILITY_VALUES } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { getRanking, reorderRanking, updateRanking } from '../../../src/api/rankings';
import { useSession } from '../../../src/auth/useSession';
import { FormError, ScreenContainer } from '../../../src/components/forms';
import type { EditableRankingItem } from '../../../src/components/RankingItemsEditor';
import { RankingItemsEditor } from '../../../src/components/RankingItemsEditor';
import { Button, Chip, TextField } from '../../../src/ui';

export default function EditRankingScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ['ranking', id],
    enabled: Boolean(session && id),
    queryFn: () => getRanking(token, id),
    retry: false,
  });
  const detail = q.data;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [items, setItems] = useState<EditableRankingItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (detail && !hydrated) {
      setTitle(detail.title);
      setDescription(detail.description ?? '');
      setCategory(detail.category ?? null);
      setVisibility(detail.visibility);
      setItems(
        detail.items.map((i) => ({
          itemId: i.itemId,
          title: i.title,
          ...(i.note ? { note: i.note } : {}),
        })),
      );
      setHydrated(true);
    }
  }, [detail, hydrated]);

  function move(from: number, to: number): void {
    setItems((prev) => {
      const next = [...prev];
      const [m] = next.splice(from, 1);
      if (m) next.splice(to, 0, m);
      return next;
    });
  }

  async function save(): Promise<void> {
    if (!session || !detail) return;
    if (title.trim().length === 0) {
      setError('Give your list a title.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateRanking(token, id, {
        title: title.trim(),
        visibility,
        description: description.trim(),
        ...(category ? { category } : {}),
      });
      const newOrder = items.map((i) => i.itemId);
      const origOrder = detail.items.map((i) => i.itemId);
      if (newOrder.join(',') !== origOrder.join(',')) {
        await reorderRanking(token, id, newOrder);
      }
      await qc.invalidateQueries({ queryKey: ['ranking', id] });
      await qc.invalidateQueries({ queryKey: ['lists-hub'] });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your changes.');
    } finally {
      setBusy(false);
    }
  }

  if (q.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tokens.color.background }}>
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }
  if (!detail) {
    return (
      <ScreenContainer>
        <Text testID="edit-tombstone" style={{ color: tokens.color.textMuted }}>
          This list is no longer available.
        </Text>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Text
        style={{
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.bold,
          fontSize: tokens.fontSize.xxl,
          fontWeight: tokens.fontWeight.bold,
          textAlign: 'center',
        }}
      >
        Edit List
      </Text>

      <TextField
        icon="edit"
        placeholder="List title"
        value={title}
        onChangeText={setTitle}
        testID="ranking-title"
      />
      <TextField
        icon="edit"
        placeholder="Description (optional)"
        value={description}
        onChangeText={setDescription}
        testID="ranking-description"
        multiline
      />

      <Text style={{ fontSize: tokens.fontSize.sm, color: tokens.color.textMuted }}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: tokens.spacing.xs }}>
          {CATEGORY_VALUES.map((c) => {
            const active = category === c;
            return (
              <Chip
                key={c}
                testID={`category-${c}`}
                label={c}
                selected={active}
                onPress={() => setCategory(active ? null : c)}
              />
            );
          })}
        </View>
      </ScrollView>

      <Text style={{ fontSize: tokens.fontSize.sm, color: tokens.color.textMuted }}>
        Who can see this
      </Text>
      <View style={{ flexDirection: 'row', gap: tokens.spacing.sm }}>
        {VISIBILITY_VALUES.map((v) => (
          <Chip
            key={v}
            testID={`visibility-${v}`}
            label={v}
            selected={visibility === v}
            onPress={() => setVisibility(v)}
          />
        ))}
      </View>

      <RankingItemsEditor
        items={items}
        onMoveUp={(i) => i > 0 && move(i, i - 1)}
        onMoveDown={(i) => i < items.length - 1 && move(i, i + 1)}
      />

      <FormError message={error} />
      <Button
        testID="ranking-save"
        label={busy ? 'Saving...' : 'Save changes'}
        disabled={busy}
        onPress={() => void save()}
      />
    </ScreenContainer>
  );
}
