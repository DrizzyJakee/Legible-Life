import type {
  AcceptedUploadMimeType,
  Category,
  CreateRankingRequest,
  ItemSearchResult,
} from '@legible/types';
import { CATEGORY_VALUES } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { searchItems } from '../../src/api/items';
import { uploadImageAsset } from '../../src/api/media';
import { createRanking } from '../../src/api/rankings';
import { useSession } from '../../src/auth/useSession';
import { FormError } from '../../src/components/forms';
import type { EditableRankingItem } from '../../src/components/RankingItemsEditor';
import { RankingItemsEditor } from '../../src/components/RankingItemsEditor';
import { listHref } from '../../src/routes';
import { Icon } from '../../src/ui';

const MAX_DESCRIPTION = 200;

function categoryLabel(category: Category): string {
  return category
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function FieldLabel({ children }: { children: string }): React.JSX.Element {
  return <Text style={styles.label}>{children}</Text>;
}

export default function NewRankingScreen(): React.JSX.Element {
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [coverAssetId, setCoverAssetId] = useState<string | null>(null);
  const [coverPreviewUri, setCoverPreviewUri] = useState<string | null>(null);
  const [items, setItems] = useState<EditableRankingItem[]>([]);
  const [itemQuery, setItemQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();
  const trimmedItemQuery = itemQuery.trim();
  const scrollRef = useRef<ScrollView>(null);
  const formY = useRef(0);
  const addItemsY = useRef(0);

  const itemSearch = useQuery({
    queryKey: ['item-search', trimmedItemQuery],
    enabled: Boolean(session) && trimmedItemQuery.length >= 2,
    queryFn: () => searchItems(token, trimmedItemQuery),
  });

  const searchResults = itemSearch.data ?? [];

  function addItem(item: ItemSearchResult): void {
    setItems((current) => {
      if (current.some((existing) => existing.itemId === item.id)) return current;
      return [...current, { itemId: item.id, title: item.title }];
    });
    setItemQuery('');
  }

  function moveItem(from: number, to: number): void {
    setItems((current) => {
      if (to < 0 || to >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      if (!moved) return current;
      next.splice(to, 0, moved);
      return next;
    });
  }

  function scrollAddItemsIntoView(): void {
    setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(formY.current + addItemsY.current - tokens.spacing.xl, 0),
        animated: true,
      });
    }, 250);
  }

  async function pickCoverPhoto(): Promise<void> {
    if (!session) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.82,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;
    try {
      setError(null);
      const uploaded = await uploadImageAsset(token, {
        uri: asset.uri,
        mimeType: (asset.mimeType ?? 'image/jpeg') as AcceptedUploadMimeType,
        byteSize: asset.fileSize ?? 0,
        width: asset.width,
        height: asset.height,
        intendedTargetType: 'ranking',
        ...(asset.fileName ? { fileName: asset.fileName } : {}),
      });
      setCoverAssetId(uploaded.id);
      setCoverPreviewUri(asset.uri);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload that cover photo.');
    }
  }

  async function publish(): Promise<void> {
    if (!session) return;
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      setError('Give your list a name.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const trimmedDescription = description.trim();
      const body: CreateRankingRequest = {
        title: trimmedTitle,
        visibility: 'public',
        ...(trimmedDescription.length > 0 ? { description: trimmedDescription } : {}),
        ...(category ? { category } : {}),
        ...(coverAssetId ? { coverMediaAssetId: coverAssetId } : {}),
        ...(items.length > 0 ? { items: items.map((item) => ({ itemId: item.itemId })) } : {}),
      };
      const res = await createRanking(token, body);
      await qc.invalidateQueries({ queryKey: ['lists-hub'] });
      router.replace(listHref(res.rankingId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create your list.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
      style={styles.root}
      testID="create-list-keyboard-avoider"
    >
      <ScrollView
        ref={scrollRef}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        testID="create-list-scroll"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + tokens.spacing.xl, paddingBottom: insets.bottom + 220 },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Create"
            hitSlop={12}
            onPress={() => router.back()}
            testID="create-list-back"
            style={styles.backButton}
          >
            <Icon name="chevron-left" size={34} color={tokens.color.text} weight={2.1} />
          </Pressable>
          <Text testID="create-list-header-title" style={styles.headerTitle}>
            Create List
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.hero}>
          <Text style={styles.title}>Create your list</Text>
          <Text style={styles.subtitle}>Build a custom list of anything you love.</Text>
        </View>

        <View
          style={styles.form}
          onLayout={(event) => {
            formY.current = event.nativeEvent.layout.y;
          }}
        >
          <View style={styles.fieldGroup}>
            <FieldLabel>List name</FieldLabel>
            <TextInput
              accessibilityLabel="List name"
              autoCapitalize="sentences"
              onChangeText={setTitle}
              placeholder="e.g. Top Movies of All Time"
              placeholderTextColor={tokens.color.textMuted}
              style={styles.inputShell}
              testID="ranking-title"
              value={title}
            />
          </View>

          <View style={styles.fieldGroup}>
            <FieldLabel>Category</FieldLabel>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: categoryOpen }}
              onPress={() => setCategoryOpen((open) => !open)}
              style={styles.inputShell}
              testID="ranking-category-field"
            >
              <Text style={[styles.inputText, category ? styles.inputTextValue : undefined]}>
                {category ? categoryLabel(category) : 'Choose a category'}
              </Text>
              <View style={categoryOpen ? styles.chevronOpen : undefined}>
                <Icon name="chevron-right" size={25} color={tokens.color.textMuted} weight={2.2} />
              </View>
            </Pressable>
            {categoryOpen ? (
              <View testID="ranking-category-dropdown" style={styles.categoryDropdown}>
                {CATEGORY_VALUES.map((value, index) => {
                  const selected = category === value;
                  return (
                    <Pressable
                      key={value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setCategory(value);
                        setCategoryOpen(false);
                      }}
                      style={[
                        styles.categoryOption,
                        index === CATEGORY_VALUES.length - 1 ? styles.categoryOptionLast : null,
                        selected ? styles.categoryOptionSelected : null,
                      ]}
                      testID={`category-${value}`}
                    >
                      <Text
                        style={[
                          styles.categoryOptionText,
                          selected ? styles.categoryOptionTextSelected : null,
                        ]}
                      >
                        {categoryLabel(value)}
                      </Text>
                      {selected ? (
                        <Icon name="check" size={22} color={tokens.color.accentDark} weight={2.4} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <FieldLabel>Description (optional)</FieldLabel>
            <View style={[styles.inputShell, styles.descriptionShell]}>
              <TextInput
                accessibilityLabel="Description"
                maxLength={MAX_DESCRIPTION}
                multiline
                onChangeText={setDescription}
                placeholder="Tell people what your list is about..."
                placeholderTextColor={tokens.color.textMuted}
                style={styles.descriptionInput}
                testID="ranking-description"
                textAlignVertical="top"
                value={description}
              />
              <Text style={styles.counter}>
                {description.length}/{MAX_DESCRIPTION}
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <FieldLabel>Cover photo</FieldLabel>
            <Pressable
              accessibilityRole="button"
              onPress={() => void pickCoverPhoto()}
              style={styles.coverPhotoShell}
              testID="ranking-cover-photo"
            >
              {coverPreviewUri ? (
                <Image
                  source={{ uri: coverPreviewUri }}
                  contentFit="cover"
                  style={styles.coverPreview}
                  testID="ranking-cover-preview"
                />
              ) : (
                <View style={styles.coverIcon}>
                  <Icon name="image" size={30} color={tokens.color.accentDark} weight={2} />
                </View>
              )}
              <View style={styles.coverCopy}>
                <Text style={styles.coverTitle}>
                  {coverAssetId ? 'Change cover photo' : 'Add cover photo'}
                </Text>
                <Text style={styles.coverSubtitle}>Choose an image for the list card.</Text>
              </View>
              <Icon name="chevron-right" size={25} color={tokens.color.accentDark} weight={2.2} />
            </Pressable>
          </View>

          <View
            style={styles.fieldGroup}
            onLayout={(event) => {
              addItemsY.current = event.nativeEvent.layout.y;
            }}
          >
            <FieldLabel>Add items</FieldLabel>
            <View style={styles.addItemsShell}>
              <Icon name="search" size={28} color={tokens.color.textMuted} weight={2} />
              <TextInput
                accessibilityLabel="Search items to add"
                autoCapitalize="none"
                onChangeText={(text) => {
                  setItemQuery(text);
                  if (text.trim().length >= 2) scrollAddItemsIntoView();
                }}
                onFocus={scrollAddItemsIntoView}
                placeholder="Search movies, places, artists, and more..."
                placeholderTextColor={tokens.color.textMuted}
                style={styles.addItemsInput}
                testID="ranking-item-search"
                value={itemQuery}
              />
            </View>
            {trimmedItemQuery.length >= 2 ? (
              <View style={styles.searchResults} testID="ranking-item-search-results">
                {searchResults.length > 0 ? (
                  searchResults.map((item) => (
                    <Pressable
                      accessibilityRole="button"
                      key={item.id}
                      onPress={() => addItem(item)}
                      style={styles.searchResultRow}
                      testID={`add-item-${item.id}`}
                    >
                      <View style={styles.resultIcon}>
                        <Icon name="plus" size={22} color={tokens.color.accentDark} weight={2.4} />
                      </View>
                      <View style={styles.resultCopy}>
                        <Text numberOfLines={1} style={styles.resultTitle}>
                          {item.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.resultSubtitle}>
                          {item.subtitle ?? categoryLabel(item.category)}
                        </Text>
                      </View>
                    </Pressable>
                  ))
                ) : itemSearch.isLoading ? (
                  <Text style={styles.resultState}>Searching...</Text>
                ) : (
                  <Text testID="ranking-item-search-empty" style={styles.resultState}>
                    No matches found.
                  </Text>
                )}
              </View>
            ) : null}
            {items.length > 0 ? (
              <RankingItemsEditor
                items={items}
                onMoveUp={(index) => moveItem(index, index - 1)}
                onMoveDown={(index) => moveItem(index, index + 1)}
                onRemove={(index) =>
                  setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))
                }
              />
            ) : null}
            <Text style={styles.addItemsNote}>
              Add items now, or add more after creating your list.
            </Text>
          </View>

          <FormError message={error} />

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={() => void publish()}
            style={[styles.createButton, busy ? styles.createButtonDisabled : null]}
            testID="ranking-publish"
          >
            <Text style={styles.createButtonText}>{busy ? 'Creating...' : 'Create List'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: tokens.color.background,
  },
  content: {
    paddingHorizontal: tokens.spacing.xl,
    gap: tokens.spacing.xxxl,
  },
  header: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: {
    color: tokens.color.accentDark,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.xl,
    fontWeight: tokens.fontWeight.bold,
  },
  headerSpacer: {
    width: 44,
  },
  hero: {
    gap: tokens.spacing.md,
  },
  title: {
    color: tokens.color.text,
    fontFamily: 'Georgia',
    fontSize: 41,
    fontWeight: '600',
    lineHeight: 48,
  },
  subtitle: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
    fontWeight: tokens.fontWeight.medium,
    lineHeight: 28,
  },
  form: {
    gap: tokens.spacing.xxl,
  },
  fieldGroup: {
    gap: tokens.spacing.md,
  },
  label: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.lg,
    fontWeight: tokens.fontWeight.bold,
  },
  inputShell: {
    minHeight: 64,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
    paddingHorizontal: tokens.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
  },
  inputText: {
    flex: 1,
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
    fontWeight: tokens.fontWeight.medium,
  },
  inputTextValue: {
    color: tokens.color.text,
  },
  chevronOpen: {
    transform: [{ rotate: '90deg' }],
  },
  categoryDropdown: {
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
    overflow: 'hidden',
    ...tokens.elevation.card,
  },
  categoryOption: {
    minHeight: 56,
    paddingHorizontal: tokens.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: tokens.color.border,
  },
  categoryOptionLast: {
    borderBottomWidth: 0,
  },
  categoryOptionSelected: {
    backgroundColor: tokens.color.accentSoft,
  },
  categoryOptionText: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    fontWeight: tokens.fontWeight.medium,
  },
  categoryOptionTextSelected: {
    color: tokens.color.accentDark,
    fontFamily: tokens.fontFamily.bold,
    fontWeight: tokens.fontWeight.bold,
  },
  descriptionShell: {
    minHeight: 176,
    alignItems: 'stretch',
    paddingTop: tokens.spacing.lg,
    paddingBottom: tokens.spacing.md,
  },
  descriptionInput: {
    flex: 1,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.lg,
    lineHeight: 26,
  },
  counter: {
    alignSelf: 'flex-end',
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    fontWeight: tokens.fontWeight.medium,
  },
  coverPhotoShell: {
    minHeight: 86,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
    padding: tokens.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  coverIcon: {
    width: 58,
    height: 58,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverPreview: {
    width: 58,
    height: 58,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.accentSoft,
  },
  coverCopy: {
    flex: 1,
    gap: 4,
  },
  coverTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.md,
    fontWeight: tokens.fontWeight.bold,
  },
  coverSubtitle: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.sm,
    fontWeight: tokens.fontWeight.medium,
  },
  addItemsShell: {
    minHeight: 64,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
    paddingHorizontal: tokens.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  addItemsInput: {
    flex: 1,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    fontWeight: tokens.fontWeight.medium,
  },
  searchResults: {
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
    overflow: 'hidden',
  },
  searchResultRow: {
    minHeight: 64,
    paddingHorizontal: tokens.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: tokens.color.border,
  },
  resultIcon: {
    width: 38,
    height: 38,
    borderRadius: tokens.radius.pill,
    backgroundColor: tokens.color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultCopy: {
    flex: 1,
  },
  resultTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.md,
    fontWeight: tokens.fontWeight.bold,
  },
  resultSubtitle: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.sm,
    fontWeight: tokens.fontWeight.medium,
  },
  resultState: {
    padding: tokens.spacing.lg,
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
  },
  addItemsNote: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: tokens.fontSize.md,
    fontWeight: tokens.fontWeight.medium,
    lineHeight: 24,
    textAlign: 'center',
  },
  createButton: {
    minHeight: 68,
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...tokens.elevation.card,
  },
  createButtonDisabled: {
    opacity: 0.68,
  },
  createButtonText: {
    color: tokens.color.onAccent,
    fontFamily: tokens.fontFamily.bold,
    fontSize: tokens.fontSize.xl,
    fontWeight: tokens.fontWeight.bold,
  },
});
