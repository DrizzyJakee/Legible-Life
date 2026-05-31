// Toggle primitive (design-refresh U5): a Legible-themed wrapper over RN Switch
// (the "Post to Friends" toggle on Create, Settings push toggles).

import { tokens } from '@legible/ui';
import { Switch } from 'react-native';

export interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel?: string;
  testID?: string;
}

export function Toggle({
  value,
  onValueChange,
  accessibilityLabel,
  testID,
}: ToggleProps): React.JSX.Element {
  return (
    <Switch
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: tokens.color.border, true: tokens.color.accent }}
      thumbColor={tokens.color.onAccent}
      ios_backgroundColor={tokens.color.border}
    />
  );
}
