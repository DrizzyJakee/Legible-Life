// Tappable icon (design-refresh U5): feed/post action row, header actions.
// Always carries an accessibilityLabel since it has no visible text.

import { tokens } from '@legible/ui';
import { Pressable, Text } from 'react-native';

import { Icon, type IconName } from './Icon';

export interface IconButtonProps {
  name: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  active?: boolean;
  size?: number;
  color?: string;
  /** Optional trailing count (e.g. like / comment counts). */
  count?: number;
  testID?: string;
}

export function IconButton({
  name,
  onPress,
  accessibilityLabel,
  active = false,
  size = 22,
  color,
  count,
  testID,
}: IconButtonProps): React.JSX.Element {
  const tint = color ?? (active ? tokens.color.accent : tokens.color.textMuted);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      hitSlop={8}
      style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.spacing.xs }}
    >
      <Icon name={name} size={size} color={tint} />
      {typeof count === 'number' ? (
        <Text style={{ color: tokens.color.textMuted, fontSize: tokens.fontSize.sm }}>{count}</Text>
      ) : null}
    </Pressable>
  );
}
