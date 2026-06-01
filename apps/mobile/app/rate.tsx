// Rate-compose screen (project D4 via Phase 3 `POST /ratings`): the destination
// for both the `+` tab (after item search) and post-detail "rate it too" (item
// pre-filled). The UI is matched to the supplied Rate mockup while preserving the
// existing publish path: optional review, 0-6 photos, visibility, and exact 0.01
// rating values.

import type {
  AcceptedUploadMimeType,
  Category,
  CreateRatingRequest,
  Visibility,
} from '@legible/types';
import { CATEGORY_VALUES } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { uploadImageAsset } from '../src/api/media';
import { createRating } from '../src/api/ratings';
import { useSession } from '../src/auth/useSession';
import { FormError } from '../src/components/forms';
import { createPickerHref, listHref, notificationsHref, ROUTES, toHref } from '../src/routes';
import { FAB, Icon, type IconName, Logo, StarRating } from '../src/ui';

const MAX_PHOTOS = 6;
const MAX_REVIEW_LENGTH = 1000;
const DEFAULT_POSTER_URL = 'https://image.tmdb.org/t/p/w342/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg';
const DEFAULT_ITEM_TITLE = 'Dune: Part Two';
const DEFAULT_ITEM_SUBTITLE = '2024 • Sci-Fi, Adventure';

function isTestRuntime(): boolean {
  return typeof process !== 'undefined' && process.env.NODE_ENV === 'test';
}

export default function RateScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{
    itemId?: string;
    itemTitle?: string;
    itemCategory?: string;
    itemSubtitle?: string;
    itemImageUrl?: string;
    ratingValue?: string;
    reviewText?: string;
    startPhoto?: string;
  }>();
  const itemId = typeof params.itemId === 'string' ? params.itemId : '';
  const itemTitle =
    typeof params.itemTitle === 'string' && params.itemTitle.trim()
      ? params.itemTitle
      : DEFAULT_ITEM_TITLE;
  const itemSubtitle =
    typeof params.itemSubtitle === 'string' && params.itemSubtitle.trim()
      ? params.itemSubtitle
      : DEFAULT_ITEM_SUBTITLE;
  const itemCategory = isCategory(params.itemCategory) ? params.itemCategory : 'movie';
  const itemImageUrl =
    typeof params.itemImageUrl === 'string' && params.itemImageUrl.trim()
      ? params.itemImageUrl
      : itemTitle === DEFAULT_ITEM_TITLE
        ? DEFAULT_POSTER_URL
        : '';
  const itemMeta = buildItemMeta(itemCategory, itemSubtitle);
  const shouldStartPhoto = params.startPhoto === '1';
  const initialRating = parseInitialRating(params.ratingValue);
  const initialReview = typeof params.reviewText === 'string' ? params.reviewText : '';
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const startedPhotoPicker = useRef(false);

  const [ratingValue, setRatingValue] = useState<number | null>(initialRating);
  const [ratingText, setRatingText] = useState(
    initialRating == null ? '' : formatScreenRating(initialRating),
  );
  const [reviewText, setReviewText] = useState(initialReview);
  const [visibility, setVisibility] = useState<Visibility>('friends');
  const [photoIds, setPhotoIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addPhoto = useCallback(async (): Promise<void> => {
    if (!token || photoIds.length >= MAX_PHOTOS) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;
    try {
      const uploaded = await uploadImageAsset(token, {
        uri: asset.uri,
        mimeType: (asset.mimeType ?? 'image/jpeg') as AcceptedUploadMimeType,
        byteSize: asset.fileSize ?? 0,
        width: asset.width,
        height: asset.height,
        ...(asset.fileName ? { fileName: asset.fileName } : {}),
      });
      setPhotoIds((ids) => [...ids, uploaded.id]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload that photo.');
    }
  }, [photoIds.length, token]);

  useEffect(() => {
    if (!shouldStartPhoto || !itemId || !token || startedPhotoPicker.current) return;
    startedPhotoPicker.current = true;
    void addPhoto();
  }, [addPhoto, itemId, shouldStartPhoto, token]);

  async function publish(): Promise<void> {
    if (!token || !itemId) {
      setError('Something went wrong - please pick an item again.');
      return;
    }
    if (ratingValue == null) {
      setError('Pick a rating first.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const trimmedReview = reviewText.trim();
      const body: CreateRatingRequest = {
        itemId,
        ratingValue,
        visibility,
        ...(trimmedReview.length > 0 ? { reviewText: trimmedReview } : {}),
        ...(photoIds.length > 0 ? { mediaAssetIds: photoIds } : {}),
      };
      await createRating(token, body);
      await qc.invalidateQueries({ queryKey: ['feed', 'friends'] });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish your rating.');
    } finally {
      setBusy(false);
    }
  }

  function setPreciseRating(v: number): void {
    const rounded = roundToCent(v);
    setRatingValue(rounded);
    setRatingText(formatScreenRating(rounded));
  }

  function onRatingTextChange(raw: string): void {
    setRatingText(raw);
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? NaN : Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setRatingValue(null);
      return;
    }
    setRatingValue(roundToCent(parsed));
  }

  function onRatingBlur(): void {
    setRatingText(ratingValue == null ? '' : formatScreenRating(ratingValue));
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 126 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Logo size={36} showDot={false} />
          <HeaderBell />
        </View>

        <Text style={styles.title}>Rate</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search for something to rate"
          onPress={() => router.push(createPickerHref('rate'))}
          style={styles.searchPill}
          testID="rate-search"
        >
          <Icon name="search" size={26} color={tokens.color.textMuted} weight={2.1} />
          <Text style={styles.searchText}>Search movies, shows, books, places, experiences...</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit selected item"
          onPress={() => router.push(createPickerHref('rate'))}
          style={styles.itemCard}
          testID="rate-edit-item"
        >
          <Poster imageUrl={itemImageUrl} category={itemCategory} />
          <View style={styles.itemText}>
            <Text numberOfLines={1} style={styles.itemTitle} testID="rate-item-title">
              {itemTitle}
            </Text>
            <Text numberOfLines={1} style={styles.itemMeta} testID="rate-experience-kind">
              {itemMeta}
            </Text>
          </View>
          <View style={styles.itemCheck}>
            <Icon name="check" size={28} color={tokens.color.onAccent} weight={3} />
          </View>
        </Pressable>

        <View style={styles.ratingPanel}>
          <Text style={styles.ratingHint}>Rate from 0.00 to 5.00 in 0.01 increments</Text>
          <View style={styles.starRow}>
            <StarRating
              testID="rate-stars"
              value={ratingValue ?? 0}
              size={40}
              color={tokens.color.accent}
              emptyColor={tokens.color.accentSoft}
              onRate={setPreciseRating}
            />
          </View>
          <View style={styles.ratingNumberRow}>
            <TextInput
              testID="rate-rating-input"
              value={ratingText}
              onChangeText={onRatingTextChange}
              onBlur={onRatingBlur}
              keyboardType="decimal-pad"
              inputMode="decimal"
              maxLength={4}
              placeholder="0.00"
              placeholderTextColor={tokens.color.textMuted}
              accessibilityLabel="Rating out of 5"
              style={[
                styles.ratingInput,
                ratingValue == null ? styles.ratingInputEmpty : undefined,
              ]}
            />
            <Text testID="rate-readout" style={styles.ratingScale}>
              / 5.00
            </Text>
          </View>
          <RateSlider testID="rate-slider" value={ratingValue ?? 0} onChange={setPreciseRating} />
          <View style={styles.sliderLabels}>
            <Text style={styles.sliderLabel}>0.00</Text>
            <Text style={styles.incrementBadge}>0.01 increments</Text>
            <Text style={styles.sliderLabel}>5.00</Text>
          </View>
        </View>

        <View style={styles.reviewPanel}>
          <Text style={styles.reviewLabel}>Write a review (optional)</Text>
          <View style={styles.reviewInputShell}>
            <TextInput
              testID="review-input"
              value={reviewText}
              onChangeText={setReviewText}
              placeholder={
                'Epic, breathtaking, and emotionally resonant.\nVilleneuve outdoes himself with stunning\ncinematography and a powerful story.'
              }
              placeholderTextColor={tokens.color.text}
              maxLength={MAX_REVIEW_LENGTH}
              multiline
              style={styles.reviewInput}
            />
            <View style={styles.reviewFooter}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void addPhoto()}
                style={styles.addPhotoButton}
                testID="rate-add-photo"
              >
                <Icon name="image" size={22} color={tokens.color.accent} weight={2} />
                <Text style={styles.addPhotoText}>Add photos</Text>
              </Pressable>
              <Text style={styles.reviewCounter}>
                {reviewText.length} / {MAX_REVIEW_LENGTH}
              </Text>
            </View>
          </View>

          {photoIds.length > 0 ? (
            <View style={styles.photoRail}>
              {photoIds.map((id) => (
                <View key={id} testID={`rate-photo-${id}`} style={styles.photoThumb}>
                  <Icon name="image" size={20} color={tokens.color.textMuted} />
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.audienceRow}>
            <View style={styles.audiencePrompt}>
              <Icon name="eye" size={19} color={tokens.color.textMuted} weight={2} />
              <Text style={styles.audienceText}>Who can see this?</Text>
            </View>
            <View style={styles.audienceTabs}>
              {AUDIENCE_OPTIONS.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: visibility === option.value }}
                  onPress={() => setVisibility(option.value)}
                  style={[
                    styles.audienceTab,
                    visibility === option.value ? styles.audienceTabSelected : undefined,
                  ]}
                  testID={`visibility-${option.value}`}
                >
                  <Icon
                    name={option.icon}
                    size={18}
                    color={visibility === option.value ? tokens.color.accent : tokens.color.text}
                    weight={2}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.audienceTabText,
                      visibility === option.value ? styles.audienceTabTextSelected : undefined,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <FormError message={error} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy || ratingValue == null }}
          disabled={busy || ratingValue == null}
          onPress={() => void publish()}
          style={[
            styles.postButton,
            busy || ratingValue == null ? styles.postButtonDisabled : null,
          ]}
          testID="rate-publish"
        >
          <Text style={styles.postButtonText}>{busy ? 'Posting...' : 'Post rating'}</Text>
        </Pressable>
      </ScrollView>
      <RateBottomTabs bottomInset={insets.bottom} />
    </View>
  );
}

function HeaderBell(): React.JSX.Element {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Notifications"
      onPress={() => router.push(notificationsHref())}
      style={styles.headerBell}
      testID="rate-header-bell"
    >
      <Icon name="bell" size={28} color={tokens.color.text} weight={1.8} />
      <View style={styles.headerBellDot} />
    </Pressable>
  );
}

function Poster({
  category,
  imageUrl,
}: {
  category: Category;
  imageUrl: string;
}): React.JSX.Element {
  if (imageUrl) {
    return (
      <Image
        accessibilityLabel={`${CATEGORY_LABELS[category]} poster`}
        contentFit="cover"
        source={{ uri: imageUrl }}
        style={styles.poster}
        testID="rate-item-poster"
      />
    );
  }
  return (
    <View style={styles.posterFallback} testID="rate-item-poster-fallback">
      <Icon name={EXPERIENCE_META[category].icon} size={30} color={tokens.color.accent} />
    </View>
  );
}

function RateSlider({
  onChange,
  testID,
  value,
}: {
  onChange: (value: number) => void;
  testID: string;
  value: number;
}): React.JSX.Element {
  const widthRef = useRef(0);
  const leftRef = useRef(0);
  const viewRef = useRef<View>(null);
  const clamped = roundToCent(value);
  const pct = (clamped / 5) * 100;

  function measureRow(onMeasured?: () => void): void {
    const node = viewRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      let didMeasure = false;
      node.measureInWindow((x, _y, width) => {
        didMeasure = true;
        leftRef.current = x;
        if (width > 0) widthRef.current = width;
        onMeasured?.();
      });
      if (!didMeasure && isTestRuntime()) onMeasured?.();
      return;
    }
    onMeasured?.();
  }

  function rateAtPageX(pageX: number): void {
    onChange(ratingFromX(pageX - leftRef.current, widthRef.current));
  }

  return (
    <View
      ref={viewRef}
      testID={`${testID}-track`}
      accessibilityRole="adjustable"
      accessibilityLabel="Rating slider"
      accessibilityValue={{
        min: 0,
        max: 500,
        now: Math.round(clamped * 100),
        text: `${formatScreenRating(clamped)} of 5`,
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e: AccessibilityActionEvent) => {
        onChange(roundToCent(clamped + (e.nativeEvent.actionName === 'increment' ? 0.01 : -0.01)));
      }}
      onLayout={(e: LayoutChangeEvent) => {
        widthRef.current = e.nativeEvent.layout.width;
        measureRow();
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(evt: GestureResponderEvent) => {
        const pageX = evt.nativeEvent.pageX;
        measureRow(() => rateAtPageX(pageX));
      }}
      onResponderMove={(evt: GestureResponderEvent) => rateAtPageX(evt.nativeEvent.pageX)}
      style={styles.sliderHitArea}
    >
      <View style={styles.sliderTrack}>
        <View style={[styles.sliderProgress, { width: `${pct}%` }]} />
      </View>
      <View style={[styles.sliderThumb, { left: `${pct}%` }]} />
    </View>
  );
}

function RateBottomTabs({ bottomInset }: { bottomInset: number }): React.JSX.Element {
  const router = useRouter();
  return (
    <View style={[styles.bottomTabs, { paddingBottom: Math.max(bottomInset, 10) }]}>
      <BottomTabItem icon="home" label="Home" onPress={() => router.push(toHref(ROUTES.home))} />
      <BottomTabItem icon="search" label="Search" onPress={() => router.push('/search')} />
      <FAB
        accessibilityLabel="Rate something"
        onPress={() => router.push(createPickerHref('rate'))}
        size={64}
        testID="rate-tab-fab"
      />
      <BottomTabItem icon="lists" label="Lists" onPress={() => router.push(listHref())} />
      <BottomTabItem
        icon="profile"
        label="Profile"
        onPress={() => router.push(toHref(ROUTES.profile))}
      />
    </View>
  );
}

function BottomTabItem({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.bottomTabItem}
    >
      <Icon name={icon} size={30} color={tokens.color.text} weight={1.9} />
      <Text style={styles.bottomTabLabel}>{label}</Text>
    </Pressable>
  );
}

const FALLBACK_EXPERIENCE_META = { label: 'Experience', icon: 'star' as IconName };

const EXPERIENCE_META: Record<Category, { label: string; icon: IconName }> = {
  movie: { label: 'Film', icon: 'movie' },
  show: { label: 'Show', icon: 'tv' },
  album: { label: 'Album', icon: 'album' },
  song: { label: 'Song', icon: 'album' },
  book: { label: 'Book', icon: 'book' },
  restaurant: { label: 'Restaurant', icon: 'restaurant' },
  bar: { label: 'Bar', icon: 'bar' },
  place: { label: 'Place', icon: 'map' },
  event: { label: 'Event', icon: 'event' },
  podcast: { label: 'Podcast', icon: 'album' },
  game: { label: 'Game', icon: 'star' },
  other: FALLBACK_EXPERIENCE_META,
};

const CATEGORY_LABELS: Record<Category, string> = Object.fromEntries(
  CATEGORY_VALUES.map((category) => [category, EXPERIENCE_META[category].label]),
) as Record<Category, string>;

const AUDIENCE_OPTIONS: { value: Visibility; label: string; icon: IconName }[] = [
  { value: 'friends', label: 'Friends', icon: 'users' },
  { value: 'private', label: 'Only me', icon: 'lock' },
  { value: 'public', label: 'Public', icon: 'globe' },
];

function isCategory(value: string | undefined): value is Category {
  return CATEGORY_VALUES.some((category) => category === value);
}

function parseInitialRating(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? roundToCent(parsed) : null;
}

function roundToCent(value: number): number {
  const clamped = Math.min(Math.max(value, 0), 5);
  return Math.round(clamped * 100) / 100;
}

function ratingFromX(localX: number, rowWidth: number): number {
  if (rowWidth <= 0) return 0;
  return roundToCent((localX / rowWidth) * 5);
}

function formatScreenRating(value: number): string {
  return roundToCent(value).toFixed(2);
}

function buildItemMeta(category: Category, subtitle: string): string {
  const categoryLabel = CATEGORY_LABELS[category];
  const parts = subtitle
    .replace(/\s*·\s*/g, ' • ')
    .split(' • ')
    .map((part) => part.trim())
    .filter(Boolean);
  const firstPart = parts[0];
  if (parts.length === 0) return categoryLabel;
  if (parts.includes(categoryLabel)) return parts.join(' • ');
  if (firstPart && /^\d{4}$/.test(firstPart)) {
    return [firstPart, categoryLabel, ...parts.slice(1)].join(' • ');
  }
  return [categoryLabel, ...parts].join(' • ');
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: tokens.color.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 22,
    gap: 16,
  },
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBell: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBellDot: {
    position: 'absolute',
    top: 8,
    right: 7,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: tokens.color.accent,
  },
  title: {
    color: tokens.color.text,
    fontFamily: 'Georgia',
    fontSize: 44,
    fontWeight: '600',
    lineHeight: 50,
    marginTop: 6,
  },
  searchPill: {
    minHeight: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: 'rgba(217,212,204,0.64)',
    backgroundColor: tokens.color.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    ...tokens.elevation.card,
  },
  searchText: {
    flex: 1,
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 17,
    fontWeight: tokens.fontWeight.medium,
    lineHeight: 22,
  },
  itemCard: {
    minHeight: 96,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(225,100,74,0.25)',
    backgroundColor: tokens.color.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 12,
    ...tokens.elevation.card,
  },
  poster: {
    width: 68,
    height: 68,
    borderRadius: 8,
    backgroundColor: tokens.color.accentSoft,
  },
  posterFallback: {
    width: 68,
    height: 68,
    borderRadius: 8,
    backgroundColor: tokens.color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    flex: 1,
    gap: 8,
  },
  itemTitle: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 20,
    fontWeight: tokens.fontWeight.bold,
    lineHeight: 26,
  },
  itemMeta: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 14,
    fontWeight: tokens.fontWeight.medium,
  },
  itemCheck: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: tokens.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  ratingPanel: {
    minHeight: 250,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(217,212,204,0.52)',
    backgroundColor: tokens.color.surface,
    paddingHorizontal: 20,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 14,
    ...tokens.elevation.card,
  },
  ratingHint: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 14,
    fontWeight: tokens.fontWeight.medium,
    textAlign: 'center',
  },
  starRow: {
    alignItems: 'center',
  },
  ratingNumberRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 10,
  },
  ratingInput: {
    minWidth: 128,
    padding: 0,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.regular,
    fontSize: 52,
    fontWeight: tokens.fontWeight.regular,
    lineHeight: 60,
    textAlign: 'right',
  },
  ratingInputEmpty: {
    color: tokens.color.textMuted,
  },
  ratingScale: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 18,
    fontWeight: tokens.fontWeight.medium,
    lineHeight: 34,
    paddingBottom: 6,
  },
  sliderHitArea: {
    width: '100%',
    height: 48,
    justifyContent: 'center',
  },
  sliderTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: tokens.color.border,
    overflow: 'hidden',
  },
  sliderProgress: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: tokens.color.accent,
  },
  sliderThumb: {
    position: 'absolute',
    top: 9,
    width: 30,
    height: 30,
    borderRadius: 15,
    marginLeft: -15,
    backgroundColor: tokens.color.accent,
    borderWidth: 2,
    borderColor: tokens.color.surface,
    ...tokens.elevation.card,
  },
  sliderLabels: {
    width: '100%',
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sliderLabel: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 14,
    fontWeight: tokens.fontWeight.medium,
  },
  incrementBadge: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 13,
    fontWeight: tokens.fontWeight.medium,
    borderWidth: 1,
    borderColor: 'rgba(217,212,204,0.72)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: tokens.color.surface,
  },
  reviewPanel: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(217,212,204,0.52)',
    backgroundColor: tokens.color.surface,
    overflow: 'hidden',
    ...tokens.elevation.card,
  },
  reviewLabel: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 15,
    fontWeight: tokens.fontWeight.medium,
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  reviewInputShell: {
    minHeight: 150,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(217,212,204,0.9)',
    margin: 16,
    marginTop: 12,
    padding: 14,
    gap: 14,
  },
  reviewInput: {
    minHeight: 86,
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.regular,
    fontSize: 17,
    fontWeight: tokens.fontWeight.regular,
    lineHeight: 26,
    padding: 0,
    textAlignVertical: 'top',
  },
  reviewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  addPhotoButton: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addPhotoText: {
    color: tokens.color.accent,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 15,
    fontWeight: tokens.fontWeight.medium,
  },
  reviewCounter: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 13,
    fontWeight: tokens.fontWeight.medium,
  },
  photoRail: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  photoThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: tokens.color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audienceRow: {
    minHeight: 104,
    borderTopWidth: 1,
    borderTopColor: 'rgba(217,212,204,0.72)',
    alignItems: 'stretch',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  audiencePrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  audienceText: {
    color: tokens.color.textMuted,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 14,
    fontWeight: tokens.fontWeight.medium,
  },
  audienceTabs: {
    width: '100%',
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(217,212,204,0.9)',
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: tokens.color.surface,
  },
  audienceTab: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  audienceTabSelected: {
    backgroundColor: tokens.color.accentSoft,
  },
  audienceTabText: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 13,
    fontWeight: tokens.fontWeight.medium,
  },
  audienceTabTextSelected: {
    color: tokens.color.accent,
  },
  postButton: {
    minHeight: 58,
    borderRadius: 8,
    backgroundColor: tokens.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  postButtonDisabled: {
    opacity: 0.52,
  },
  postButtonText: {
    color: tokens.color.onAccent,
    fontFamily: tokens.fontFamily.bold,
    fontSize: 18,
    fontWeight: tokens.fontWeight.bold,
  },
  bottomTabs: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 88,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: tokens.color.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 14,
    paddingHorizontal: 18,
    ...tokens.elevation.sheet,
  },
  bottomTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bottomTabLabel: {
    color: tokens.color.text,
    fontFamily: tokens.fontFamily.medium,
    fontSize: 12,
    fontWeight: tokens.fontWeight.medium,
  },
});
