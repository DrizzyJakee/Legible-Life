// Generated-collage cover (project H6 / P7o). When a ranking has an uploaded
// cover, render it; otherwise compose a deterministic grid from the top item
// thumbnails (1 → full / 2 → side-by-side / 3–4 → 2×2). Items with no image get a
// neutral placeholder tile. Ordering is by ranking position (the previewItems
// order from the server).

import type { ItemPreview } from '@legible/types';
import { tokens } from '@legible/ui';
import { Image } from 'expo-image';
import { View } from 'react-native';

export function CollageCover({
  coverImageUrl,
  previewItems,
  size = 56,
  testID,
}: {
  coverImageUrl?: string | undefined;
  previewItems: ItemPreview[];
  size?: number;
  testID?: string;
}): React.JSX.Element {
  if (coverImageUrl) {
    return (
      <Image
        testID={testID ?? 'list-cover'}
        source={{ uri: coverImageUrl }}
        contentFit="cover"
        style={{
          width: size,
          height: size,
          borderRadius: tokens.radius.md,
          backgroundColor: tokens.color.surfaceMuted,
        }}
      />
    );
  }

  const tiles = previewItems.slice(0, 4);
  return (
    <View
      testID={testID ?? 'list-collage'}
      style={{
        width: size,
        height: size,
        borderRadius: tokens.radius.md,
        overflow: 'hidden',
        backgroundColor: tokens.color.surfaceMuted,
        flexDirection: 'row',
        flexWrap: 'wrap',
      }}
    >
      {tiles.map((it, i) => {
        const w = tiles.length === 1 ? size : size / 2;
        const h = tiles.length <= 2 ? size : size / 2;
        return it.imageUrl ? (
          <Image
            key={`${it.id}-${i}`}
            source={{ uri: it.imageUrl }}
            contentFit="cover"
            style={{ width: w, height: h }}
          />
        ) : (
          <View
            key={`${it.id}-${i}`}
            testID="collage-placeholder"
            style={{ width: w, height: h, backgroundColor: tokens.color.border }}
          />
        );
      })}
    </View>
  );
}
