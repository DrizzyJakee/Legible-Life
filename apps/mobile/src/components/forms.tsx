// Minimal Legible-themed form primitives shared by the auth + profile screens.

import { tokens } from '@legible/ui';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Scrollable themed screen body. Pass `safeTop` on screens without a navigation
 * header (the auth group) so the content clears the status bar / notch; screens
 * that render a nav header already sit below the safe area and should leave it off.
 */
export function ScreenContainer({
  children,
  safeTop = false,
}: {
  children: ReactNode;
  safeTop?: boolean;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tokens.color.background }}
      contentContainerStyle={{
        padding: tokens.spacing.xl,
        paddingTop: safeTop ? insets.top + tokens.spacing.xl : tokens.spacing.xl,
        gap: tokens.spacing.lg,
      }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function ScreenTitle({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <Text
      style={{
        fontSize: tokens.fontSize.display,
        fontWeight: tokens.fontWeight.semibold,
        color: tokens.color.text,
      }}
    >
      {children}
    </Text>
  );
}

type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
} & Omit<TextInputProps, 'value' | 'onChangeText' | 'style'>;

export function TextField({
  label,
  value,
  onChangeText,
  ...rest
}: TextFieldProps): React.JSX.Element {
  return (
    <View style={{ gap: tokens.spacing.xs }}>
      <Text style={{ fontSize: tokens.fontSize.sm, color: tokens.color.textMuted }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={tokens.color.textMuted}
        style={{
          borderWidth: 1,
          borderColor: tokens.color.border,
          borderRadius: tokens.radius.md,
          backgroundColor: tokens.color.surface,
          color: tokens.color.text,
          paddingHorizontal: tokens.spacing.md,
          paddingVertical: tokens.spacing.sm,
          fontSize: tokens.fontSize.md,
        }}
        {...rest}
      />
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{
        backgroundColor: disabled ? tokens.color.surfaceMuted : tokens.color.accent,
        borderRadius: tokens.radius.md,
        paddingVertical: tokens.spacing.md,
        alignItems: 'center',
      }}
    >
      <Text
        style={{
          color: tokens.color.background,
          fontSize: tokens.fontSize.md,
          fontWeight: tokens.fontWeight.semibold,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function FormError({ message }: { message: string | null }): React.JSX.Element | null {
  if (!message) return null;
  return (
    <Text
      testID="form-error"
      style={{ color: tokens.color.accentDark, fontSize: tokens.fontSize.sm }}
    >
      {message}
    </Text>
  );
}
