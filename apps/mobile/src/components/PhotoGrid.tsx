// Rating-post photo layout (project F5): single large image, 2-up, or 3+ with a
// `+N` overlay on the third tile. Serves the Phase 2 `feed` rendition via
// expo-image. Returns null when there are no photos.

import type { MediaAssetPreview } from '@legible/types';
import { tokens } from '@legible/ui';
import { Image } from 'expo-image';
import { Text, View } from 'react-native';

function Tile({
  photo,
  height,
  overlay,
}: {
  photo: MediaAssetPreview;
  height: number;
  overlay?: string;
}): React.JSX.Element {
  return (
    <View style={{ flex: 1, height, borderRadius: tokens.radius.md, overflow: 'hidden' }}>
      <Image
        source={{ uri: photo.url }}
        contentFit="cover"
        style={{ width: '100%', height: '100%' }}
        {...(photo.blurhash ? { placeholder: { blurhash: photo.blurhash } } : {})}
        {...(photo.altText ? { accessibilityLabel: photo.altText } : {})}
      />
      {overlay ? (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: tokens.color.scrim,
          }}
        >
          <Text
            style={{
              color: tokens.color.onAccent,
              fontSize: tokens.fontSize.xl,
              fontWeight: tokens.fontWeight.bold,
            }}
          >
            {overlay}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function PhotoGrid({ photos }: { photos: MediaAssetPreview[] }): React.JSX.Element | null {
  if (photos.length === 0) return null;

  if (photos.length === 1) {
    const only = photos[0];
    if (!only) return null;
    return (
      <View testID="photo-grid-single">
        <Tile photo={only} height={220} />
      </View>
    );
  }

  if (photos.length === 2) {
    const [a, b] = photos;
    if (!a || !b) return null;
    return (
      <View testID="photo-grid-2up" style={{ flexDirection: 'row', gap: tokens.spacing.xs }}>
        <Tile photo={a} height={160} />
        <Tile photo={b} height={160} />
      </View>
    );
  }

  // 3+ : first three tiles, with a `+N` overlay on the third when there are more.
  const first = photos[0];
  const second = photos[1];
  const third = photos[2];
  if (!first || !second || !third) return null;
  const extra = photos.length - 3;
  return (
    <View testID="photo-grid-plus" style={{ flexDirection: 'row', gap: tokens.spacing.xs }}>
      <Tile photo={first} height={120} />
      <Tile photo={second} height={120} />
      <Tile photo={third} height={120} {...(extra > 0 ? { overlay: `+${extra}` } : {})} />
    </View>
  );
}
