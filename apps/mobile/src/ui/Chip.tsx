// Pill chip primitive (design-refresh U5): taste-identity tags + filter chips
// (Notifications, Search). Selected chips fill with a soft accent tint; pressable
// only when `onPress` is given.

import { tokens } from '@legible/ui';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
}

export function Chip({ label, selected = false, onPress, testID }: ChipProps): React.JSX.Element {
  const style: ViewStyle = {
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.xs + 2,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    borderColor: selected ? tokens.color.accent : tokens.color.border,
    backgroundColor: selected ? tokens.color.accentSoft : tokens.color.surface,
  };
  const text = (
    <Text
      style={{
        color: selected ? tokens.color.accentDark : tokens.color.textMuted,
        fontSize: tokens.fontSize.sm,
        fontFamily: selected ? tokens.fontFamily.semibold : tokens.fontFamily.medium,
        fontWeight: selected ? tokens.fontWeight.semibold : tokens.fontWeight.medium,
      }}
    >
      {label}
    </Text>
  );
  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={style}
      >
        {text}
      </Pressable>
    );
  }
  return (
    <View testID={testID} style={style}>
      {text}
    </View>
  );
}
