// Surface container primitive (design-refresh U5): the rounded, subtly-elevated
// card the mockups use everywhere (feed, lists, profile sections). Becomes a
// Pressable when `onPress` is given.

import { tokens } from '@legible/ui';
import type { ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  /** Drop the default inner padding (for media-edge-to-edge cards). */
  flush?: boolean;
  style?: ViewStyle;
  testID?: string;
}

export function Card({ children, onPress, flush, style, testID }: CardProps): React.JSX.Element {
  const base: ViewStyle = {
    backgroundColor: tokens.color.surface,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.color.border,
    padding: flush ? 0 : tokens.spacing.md,
    overflow: 'hidden',
    ...tokens.elevation.card,
    ...style,
  };
  if (onPress) {
    return (
      <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={base}>
        {children}
      </Pressable>
    );
  }
  return (
    <View testID={testID} style={base}>
      {children}
    </View>
  );
}
