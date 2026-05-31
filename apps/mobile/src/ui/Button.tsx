// Button primitive (design-refresh U5): primary = dark/near-black with white
// text; secondary = outlined light. Orange is reserved for links, not buttons.

import { tokens } from '@legible/ui';
import { Pressable, Text, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';

export interface ButtonProps {
  label: string;
  variant?: 'primary' | 'secondary';
  onPress?: () => void;
  disabled?: boolean;
  leftIcon?: IconName;
  testID?: string;
  style?: ViewStyle;
}

export function Button({
  label,
  variant = 'primary',
  onPress,
  disabled = false,
  leftIcon,
  testID,
  style,
}: ButtonProps): React.JSX.Element {
  const primary = variant === 'primary';
  const bg = primary ? tokens.color.buttonPrimaryBg : 'transparent';
  const fg = primary ? tokens.color.buttonPrimaryText : tokens.color.buttonSecondaryText;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: tokens.spacing.sm,
        paddingVertical: tokens.spacing.md + 2,
        paddingHorizontal: tokens.spacing.lg,
        borderRadius: tokens.radius.lg,
        backgroundColor: bg,
        borderWidth: primary ? 0 : 1,
        borderColor: tokens.color.buttonSecondaryBorder,
        opacity: disabled ? 0.5 : 1,
        ...style,
      }}
    >
      {leftIcon ? <Icon name={leftIcon} size={18} color={fg} /> : null}
      <Text
        style={{
          color: fg,
          fontFamily: tokens.fontFamily.semibold,
          fontWeight: tokens.fontWeight.semibold,
          fontSize: tokens.fontSize.md,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
