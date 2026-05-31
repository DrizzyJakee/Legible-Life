// Text input primitive (design-refresh U5): a rounded field on a light surface
// with a leading icon, an optional trailing eye-toggle for secure entry, and
// helper text. Forwards the common RN TextInput props the auth/compose screens
// need.

import { tokens } from '@legible/ui';
import { useState, type Ref } from 'react';
import { Pressable, Text, TextInput, type TextInputProps, View } from 'react-native';

import { Icon, type IconName } from './Icon';

export interface TextFieldProps {
  icon?: IconName;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  secure?: boolean;
  helperText?: string;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  keyboardType?: TextInputProps['keyboardType'];
  autoCorrect?: boolean;
  multiline?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  inputRef?: Ref<TextInput>;
}

export function TextField({
  icon,
  placeholder,
  value,
  onChangeText,
  secure = false,
  helperText,
  autoCapitalize,
  keyboardType,
  autoCorrect,
  multiline,
  testID,
  accessibilityLabel,
  inputRef,
}: TextFieldProps): React.JSX.Element {
  const [hidden, setHidden] = useState(secure);
  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          gap: tokens.spacing.sm,
          backgroundColor: tokens.color.inputBg,
          borderWidth: 1,
          borderColor: tokens.color.inputBorder,
          borderRadius: tokens.radius.lg,
          paddingHorizontal: tokens.spacing.md,
          paddingVertical: tokens.spacing.md,
        }}
      >
        {icon ? <Icon name={icon} size={20} color={tokens.color.placeholder} /> : null}
        <TextInput
          ref={inputRef}
          testID={testID}
          accessibilityLabel={accessibilityLabel ?? placeholder}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={tokens.color.placeholder}
          secureTextEntry={hidden}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          autoCorrect={autoCorrect}
          multiline={multiline}
          style={{
            flex: 1,
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.regular,
            fontSize: tokens.fontSize.md,
            minHeight: multiline ? 96 : undefined,
            textAlignVertical: multiline ? 'top' : 'center',
          }}
        />
        {secure ? (
          <Pressable
            testID={testID ? `${testID}-eye` : undefined}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
          >
            <Icon name={hidden ? 'eye' : 'eye-off'} size={20} color={tokens.color.placeholder} />
          </Pressable>
        ) : null}
      </View>
      {helperText ? (
        <Text
          style={{
            color: tokens.color.textMuted,
            fontSize: tokens.fontSize.xs,
            marginTop: tokens.spacing.xs,
            marginLeft: tokens.spacing.xs,
          }}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
