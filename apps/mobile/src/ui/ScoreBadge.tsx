// The "Legible Score" badge (design-refresh U5): the big right-aligned score
// (0–10, one decimal) over a small "Legible Score" label, as in the feed/post/
// search rows.

import { tokens } from '@legible/ui';
import { Text, View } from 'react-native';

export interface ScoreBadgeProps {
  value: number;
  label?: string;
  /** Score font size; the label scales down from it. */
  size?: number;
}

export function ScoreBadge({
  value,
  label = 'Legible Score',
  size = tokens.fontSize.xl,
}: ScoreBadgeProps): React.JSX.Element {
  return (
    <View accessibilityRole="text" accessibilityLabel={`${label} ${value.toFixed(1)}`}>
      <Text
        style={{
          color: tokens.color.scoreBadgeText,
          fontFamily: tokens.fontFamily.bold,
          fontWeight: tokens.fontWeight.bold,
          fontSize: size,
          textAlign: 'right',
        }}
      >
        {value.toFixed(1)}
      </Text>
      <Text
        style={{
          color: tokens.color.scoreBadgeLabel,
          fontFamily: tokens.fontFamily.medium,
          fontSize: tokens.fontSize.xs,
          textAlign: 'right',
        }}
      >
        {label}
      </Text>
    </View>
  );
}
