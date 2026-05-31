// A single bottom-tab item (design-refresh U6): icon over label, accent when
// focused. Used by the custom tab bar so the center slot can host the FAB.

import { tokens } from '@legible/ui';
import { Pressable, Text } from 'react-native';

import { Icon, type IconName } from './Icon';

export interface TabBarButtonProps {
  name: IconName;
  label: string;
  focused: boolean;
  onPress: () => void;
  testID?: string;
}

export function TabBarButton({
  name,
  label,
  focused,
  onPress,
  testID,
}: TabBarButtonProps): React.JSX.Element {
  const tint = focused ? tokens.color.accent : tokens.color.textMuted;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
    >
      <Icon name={name} size={24} color={tint} />
      <Text
        style={{
          color: tint,
          fontFamily: tokens.fontFamily.medium,
          fontSize: tokens.fontSize.xs,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
