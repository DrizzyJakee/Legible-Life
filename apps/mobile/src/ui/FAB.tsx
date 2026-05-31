// The center compose FAB (design-refresh U6): an accent circle with a white
// plus, sitting in the middle of the bottom tab bar.

import { tokens } from '@legible/ui';
import { Pressable } from 'react-native';

import { Icon } from './Icon';

export interface FABProps {
  onPress: () => void;
  accessibilityLabel?: string;
  size?: number;
  testID?: string;
}

export function FAB({
  onPress,
  accessibilityLabel = 'Add',
  size = 52,
  testID,
}: FABProps): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tokens.color.fab,
        alignItems: 'center',
        justifyContent: 'center',
        ...tokens.elevation.card,
      }}
    >
      <Icon name="plus" size={size * 0.5} color={tokens.color.onAccent} weight={2.5} />
    </Pressable>
  );
}
