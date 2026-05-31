// Round avatar primitive (design-refresh U5). Shows the image when a url is
// given, else a muted placeholder carrying the first initial of `name`.

import { tokens } from '@legible/ui';
import { Image } from 'expo-image';
import { Text, View } from 'react-native';

export interface AvatarProps {
  url?: string | undefined;
  size?: number;
  /** Used for the initial fallback when there is no image. */
  name?: string | undefined;
}

export function Avatar({ url, size = 40, name }: AvatarProps): React.JSX.Element {
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
        accessibilityRole="image"
      />
    );
  }
  const initial = (name?.trim()?.[0] ?? '?').toUpperCase();
  return (
    <View
      accessibilityRole="image"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tokens.color.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: tokens.color.textMuted,
          fontWeight: tokens.fontWeight.semibold,
          fontFamily: tokens.fontFamily.semibold,
          fontSize: size * 0.42,
        }}
      >
        {initial}
      </Text>
    </View>
  );
}
