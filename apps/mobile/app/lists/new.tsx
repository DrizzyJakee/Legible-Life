// Create a ranking (project H1/H2 / P7q). Title, optional description, category,
// visibility, optional cover (Phase-2 media), add items via Phase-3 item search,
// up/down reorder (RankingItemsEditor — no drag lib), then Publish → POST
// /rankings. The new list opens on publish.

import type {
  AcceptedUploadMimeType,
  Category,
  CreateRankingRequest,
  ItemSearchResult,
  Visibility,
} from '@legible/types';
import { CATEGORY_VALUES, VISIBILITY_VALUES } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { searchItems } from '../../src/api/items';
import { uploadImageAsset } from '../../src/api/media';
import { createRanking } from '../../src/api/rankings';
import { useSession } from '../../src/auth/useSession';
import { FormError, ScreenContainer } from '../../src/components/forms';
import type { EditableRankingItem } from '../../src/components/RankingItemsEditor';
import { RankingItemsEditor } from '../../src/components/RankingItemsEditor';
import { listHref } from '../../src/routes';
import { Button, Card, Chip, Icon, TextField } from '../../src/ui';

export default function NewRankingScreen(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [coverId, setCoverId] = useState<string | null>(null);
  const [items, setItems] = useState<EditableRankingItem[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const search = useQuery({
    queryKey: ['item-search', q.trim()],
    enabled: Boolean(session) && q.trim().length >= 2,
    queryFn: () => searchItems(token, q.trim()),
  });
  const results = search.data ?? [];

  function addItem(it: ItemSearchResult): void {
    setItems((prev) =>
      prev.some((x) => x.itemId === it.id) ? prev : [...prev, { itemId: it.id, title: it.title }],
    );
    setQ('');
  }
  function move(from: number, to: number): void {
    setItems((prev) => {
      const next = [...prev];
      const [m] = next.splice(from, 1);
      if (m) next.splice(to, 0, m);
      return next;
    });
  }

  async function pickCover(): Promise<void> {
    if (!session) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;
    try {
      const uploaded = await uploadImageAsset(session.access_token, {
        uri: asset.uri,
        mimeType: (asset.mimeType ?? 'image/jpeg') as AcceptedUploadMimeType,
        byteSize: asset.fileSize ?? 0,
        width: asset.width,
        height: asset.height,
        ...(asset.fileName ? { fileName: asset.fileName } : {}),
      });
      setCoverId(uploaded.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload that cover.');
    }
  }

  async function publish(): Promise<void> {
    if (!session) return;
    if (title.trim().length === 0) {
      setError('Give your list a title.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body: CreateRankingRequest = {
        title: title.trim(),
        visibility,
        ...(description.trim().length > 0 ? { description: description.trim() } : {}),
        ...(category ? { category } : {}),
        ...(coverId ? { coverMediaAssetId: coverId } : {}),
        ...(items.length > 0 ? { items: items.map((i) => ({ itemId: i.itemId })) } : {}),
      };
      const res = await createRanking(token, body);
      // list_created + first_list_created (O2/O3) are emitted server-side.
      await qc.invalidateQueries({ queryKey: ['lists-hub'] });
      router.replace(listHref(res.rankingId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create your list.');
    } finally {
      setBusy(false);
    }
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
        New List
      </Text>

      <Card style={{ alignItems: 'center', gap: tokens.spacing.sm }}>
        <Icon name="camera" size={34} color={tokens.color.textMuted} />
        <Pressable
          testID="ranking-add-cover"
          accessibilityRole="button"
          onPress={() => void pickCover()}
        >
          <Text style={{ color: tokens.color.accent, fontWeight: tokens.fontWeight.semibold }}>
            {coverId ? 'Cover added' : 'Add Cover Photo'}
          </Text>
        </Pressable>
      </Card>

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

      <TextField
        icon="search"
        placeholder="Search and add items"
        value={q}
        onChangeText={setQ}
        testID="ranking-item-search"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {results.map((it) => (
        <Pressable
          key={it.id}
          testID={`add-item-${it.id}`}
          accessibilityRole="button"
          onPress={() => addItem(it)}
          style={{
            paddingVertical: tokens.spacing.sm,
            borderBottomWidth: 1,
            borderBottomColor: tokens.color.border,
          }}
        >
          <Text style={{ color: tokens.color.text, fontWeight: tokens.fontWeight.medium }}>
            {it.title}
          </Text>
        </Pressable>
      ))}

      <RankingItemsEditor
        items={items}
        onMoveUp={(i) => i > 0 && move(i, i - 1)}
        onMoveDown={(i) => i < items.length - 1 && move(i, i + 1)}
        onRemove={(i) => setItems((prev) => prev.filter((_, idx) => idx !== i))}
      />

      <FormError message={error} />
      <Button
        testID="ranking-publish"
        label={busy ? 'Publishing...' : 'Create List'}
        disabled={busy}
        onPress={() => void publish()}
      />
    </ScreenContainer>
  );
}
