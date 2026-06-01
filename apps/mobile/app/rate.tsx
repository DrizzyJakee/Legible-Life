// Rate-compose screen (project D4 via Phase 3 `POST /ratings`): the destination
// for both the `+` tab (after item search) and post-detail "rate it too" (item
// pre-filled). Rate 0–5 (drag the stars → nearest 0.1; tap the number → type an
// exact 0.01 value like 4.82; starts empty), optional review, 0–6 photos via the Phase 2
// pipeline, visibility. Publishing produces one activity_events row (0019
// trigger) that lands at the top of the author's Friends feed (P5p / P5q).

import type {
  AcceptedUploadMimeType,
  Category,
  CreateRatingRequest,
  Visibility,
} from '@legible/types';
import { CATEGORY_VALUES, VISIBILITY_VALUES } from '@legible/types';
import { tokens } from '@legible/ui';
import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { uploadImageAsset } from '../src/api/media';
import { createRating } from '../src/api/ratings';
import { useSession } from '../src/auth/useSession';
import { FormError, ScreenContainer } from '../src/components/forms';
import { createPickerHref } from '../src/routes';
import {
  Button,
  Card,
  Chip,
  Icon,
  IconButton,
  StarRating,
  TextField,
  Toggle,
  type IconName,
} from '../src/ui';
import { formatRating } from '../src/ui/StarRating';

const MAX_PHOTOS = 6;

export default function RateScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{
    itemId?: string;
    itemTitle?: string;
    itemCategory?: string;
    itemSubtitle?: string;
    startPhoto?: string;
  }>();
  const itemId = typeof params.itemId === 'string' ? params.itemId : '';
  const itemTitle = typeof params.itemTitle === 'string' ? params.itemTitle : 'this item';
  const itemSubtitle = typeof params.itemSubtitle === 'string' ? params.itemSubtitle : '';
  const itemCategory = isCategory(params.itemCategory) ? params.itemCategory : null;
  const experienceMeta = itemCategory ? EXPERIENCE_META[itemCategory] : FALLBACK_EXPERIENCE_META;
  const experienceLabel = itemSubtitle
    ? `${experienceMeta.label} · ${itemSubtitle}`
    : experienceMeta.label;
  const shouldStartPhoto = params.startPhoto === '1';
  const { session } = useSession();
  const token = session?.access_token ?? '';
  const router = useRouter();
  const qc = useQueryClient();
  const startedPhotoPicker = useRef(false);

  const [ratingValue, setRatingValue] = useState<number | null>(null);
  // The typed buffer for the editable readout, kept separate from `ratingValue` so
  // intermediate states ("4.", "") don't fight the parsed number.
  const [ratingText, setRatingText] = useState('');
  const [reviewText, setReviewText] = useState('');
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
      setError('Something went wrong — please pick an item again.');
      return;
    }
    if (ratingValue == null) {
      setError('Pick a rating first.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const body: CreateRatingRequest = {
        itemId,
        ratingValue,
        visibility,
        ...(reviewText.trim().length > 0 ? { reviewText } : {}),
        ...(photoIds.length > 0 ? { mediaAssetIds: photoIds } : {}),
      };
      await createRating(token, body);
      // rating_created (O3) is emitted by the ratings edge function, not here.
      await qc.invalidateQueries({ queryKey: ['feed', 'friends'] });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish your rating.');
    } finally {
      setBusy(false);
    }
  }

  // Stars drag/tap → set the 0.1-rounded value and mirror it into the typed field.
  function setRatingFromStars(v: number): void {
    setRatingValue(v);
    setRatingText(formatRating(v));
  }
  // Typed entry → parse, clamp to [0,5], round to 2 dp (the field also caps length at
  // 4 chars so 3-decimal input is impossible); empty/invalid leaves the rating unset.
  function onRatingTextChange(raw: string): void {
    setRatingText(raw);
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? NaN : Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setRatingValue(null);
      return;
    }
    const clamped = Math.min(Math.max(parsed, 0), 5);
    setRatingValue(Math.round(clamped * 100) / 100);
  }
  // On blur, normalize the buffer to the canonical formatted value (or clear it).
  function onRatingBlur(): void {
    setRatingText(ratingValue == null ? '' : formatRating(ratingValue));
  }

  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="x" accessibilityLabel="Close" onPress={() => router.back()} />
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontSize: tokens.fontSize.lg,
            fontWeight: tokens.fontWeight.bold,
          }}
        >
          Rate something
        </Text>
        <View style={{ width: 32 }} />
      </View>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: tokens.radius.md,
            backgroundColor: tokens.color.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={experienceMeta.icon} size={28} color={tokens.color.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            testID="rate-item-title"
            style={{
              fontSize: tokens.fontSize.lg,
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.bold,
              fontWeight: tokens.fontWeight.bold,
            }}
          >
            {itemTitle}
          </Text>
          <Text
            testID="rate-experience-kind"
            style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}
          >
            {experienceLabel}
          </Text>
        </View>
        <Pressable
          testID="rate-edit-item"
          accessibilityRole="button"
          accessibilityLabel="Edit item"
          onPress={() => router.push(createPickerHref('rate'))}
        >
          <Text style={{ color: tokens.color.link, fontFamily: tokens.fontFamily.semibold }}>
            Edit
          </Text>
        </Pressable>
      </Card>

      <View style={{ gap: tokens.spacing.xs }}>
        <Text
          style={{
            fontSize: tokens.fontSize.sm,
            color: tokens.color.textMuted,
            fontFamily: tokens.fontFamily.semibold,
          }}
        >
          Your rating
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.md }}>
          <StarRating
            testID="rate-stars"
            value={ratingValue ?? 0}
            size={34}
            onRate={setRatingFromStars}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}>
            <TextInput
              testID="rate-rating-input"
              value={ratingText}
              onChangeText={onRatingTextChange}
              onBlur={onRatingBlur}
              keyboardType="decimal-pad"
              inputMode="decimal"
              maxLength={4}
              placeholder="—"
              placeholderTextColor={tokens.color.textMuted}
              accessibilityLabel="Rating out of 5"
              style={{
                minWidth: 52,
                paddingVertical: 2,
                fontSize: tokens.fontSize.lg,
                color: ratingValue == null ? tokens.color.textMuted : tokens.color.text,
                fontWeight: tokens.fontWeight.semibold,
                textAlign: 'center',
              }}
            />
            <Text
              testID="rate-readout"
              style={{
                fontSize: tokens.fontSize.lg,
                color: ratingValue == null ? tokens.color.textMuted : tokens.color.text,
                fontWeight: tokens.fontWeight.semibold,
              }}
            >
              {ratingValue == null ? 'Drag or type to rate' : '/ 5'}
            </Text>
          </View>
        </View>
      </View>

      <TextField
        icon="edit"
        placeholder="Review (optional)"
        value={reviewText}
        onChangeText={setReviewText}
        testID="review-input"
        multiline
      />
      <Text
        style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.xs, textAlign: 'right' }}
      >
        {reviewText.length}/500
      </Text>

      <View style={{ gap: tokens.spacing.sm }}>
        <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>
          Add photos (optional)
        </Text>
        <View style={{ flexDirection: 'row', gap: tokens.spacing.sm }}>
          {photoIds.map((id) => (
            <View
              key={id}
              testID={`rate-photo-${id}`}
              style={{
                width: 58,
                height: 58,
                borderRadius: tokens.radius.md,
                backgroundColor: tokens.color.surfaceMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="camera" size={20} color={tokens.color.textMuted} />
            </View>
          ))}
          <Pressable
            testID="rate-add-photo"
            accessibilityRole="button"
            onPress={() => void addPhoto()}
            style={{
              width: 58,
              height: 58,
              borderRadius: tokens.radius.md,
              borderWidth: 1,
              borderColor: tokens.color.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="plus" size={22} color={tokens.color.accent} />
          </Pressable>
        </View>
      </View>

      <Card style={{ gap: tokens.spacing.md }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
            <Icon name="person-add" size={18} color={tokens.color.textMuted} />
            <Text style={{ color: tokens.color.text }}>Post to Friends</Text>
          </View>
          <Toggle
            testID="post-to-friends"
            value={visibility === 'friends'}
            onValueChange={(on) => setVisibility(on ? 'friends' : 'public')}
          />
        </View>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.sm }}>
            <Icon name="lists" size={18} color={tokens.color.textMuted} />
            <Text style={{ color: tokens.color.text }}>Add to a List</Text>
          </View>
          <Text style={{ color: tokens.color.textMuted }}>My Favorites</Text>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.spacing.xs }}>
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

      <FormError message={error} />
      <Button
        testID="rate-publish"
        label={busy ? 'Publishing...' : 'Share rating'}
        disabled={busy || ratingValue == null}
        onPress={() => void publish()}
      />
    </ScreenContainer>
  );
}

const FALLBACK_EXPERIENCE_META = { label: 'Experience', icon: 'star' as IconName };

const EXPERIENCE_META: Record<Category, { label: string; icon: IconName }> = {
  movie: { label: 'Movie', icon: 'movie' },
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

function isCategory(value: string | undefined): value is Category {
  return CATEGORY_VALUES.some((category) => category === value);
}
