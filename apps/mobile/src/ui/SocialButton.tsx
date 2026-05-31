// "Continue with" social buttons (design-refresh U5/U18/U19): outlined square
// buttons for Apple / Google / Email. Apple is a drawn silhouette; Google is the
// brand "G" (the official multicolor mark is a deferred brand asset); Email uses
// the mail icon. Google is rendered inert (disabled) until real OAuth ships.

import { tokens } from '@legible/ui';
import { Pressable, Text } from 'react-native';
import { Path, Svg } from 'react-native-svg';

import { Icon } from './Icon';

export type SocialProvider = 'apple' | 'google' | 'email';

export interface SocialButtonProps {
  provider: SocialProvider;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
}

function AppleGlyph(): React.JSX.Element {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" accessibilityRole="image">
      <Path
        d="M16.55 12.35c-.03-2.03 1.64-3 1.72-3.05-.94-1.38-2.4-1.57-2.92-1.59-1.24-.13-2.43.73-3.06.73-.63 0-1.6-.71-2.63-.69-1.36.02-2.61.79-3.31 2.01-1.41 2.45-.36 6.08 1.01 8.06.67.97 1.47 2.06 2.52 2.02 1.01-.04 1.39-.65 2.61-.65 1.22 0 1.56.65 2.63.63 1.08-.02 1.77-.99 2.44-1.96.77-1.13 1.09-2.23 1.11-2.29-.02-.01-2.09-.8-2.12-3.22zM14.54 6.4c.56-.68.94-1.62.84-2.56-.81.03-1.79.54-2.37 1.22-.52.6-.98 1.56-.86 2.48.9.07 1.83-.46 2.39-1.14z"
        fill={tokens.color.brand.apple}
      />
    </Svg>
  );
}

const LABELS: Record<SocialProvider, string> = {
  apple: 'Continue with Apple',
  google: 'Continue with Google',
  email: 'Continue with email',
};

export function SocialButton({
  provider,
  onPress,
  disabled = false,
  testID,
}: SocialButtonProps): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={LABELS[provider]}
      accessibilityState={{ disabled }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={{
        flex: 1,
        height: 52,
        borderRadius: tokens.radius.lg,
        borderWidth: 1,
        borderColor: tokens.color.buttonSecondaryBorder,
        backgroundColor: tokens.color.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {provider === 'apple' ? <AppleGlyph /> : null}
      {provider === 'google' ? (
        <Text
          style={{
            color: tokens.color.brand.google,
            fontFamily: tokens.fontFamily.bold,
            fontWeight: tokens.fontWeight.bold,
            fontSize: tokens.fontSize.xl,
          }}
        >
          G
        </Text>
      ) : null}
      {provider === 'email' ? <Icon name="mail" size={22} color={tokens.color.accent} /> : null}
    </Pressable>
  );
}
