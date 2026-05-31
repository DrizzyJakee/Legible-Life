import { tokens } from '@legible/ui';
import { Text, View } from 'react-native';

type PlaceholderScreenProps = {
  name: string;
  description: string;
};

/**
 * Phase 1 tab body. Each tab renders one of these with a tab-specific
 * description noting which later phase ships the real surface.
 */
export function PlaceholderScreen({ name, description }: PlaceholderScreenProps) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: tokens.color.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: tokens.spacing.xl,
      }}
    >
      <Text
        style={{
          fontSize: tokens.fontSize.display,
          fontWeight: tokens.fontWeight.semibold,
          color: tokens.color.text,
          marginBottom: tokens.spacing.lg,
        }}
      >
        {name}
      </Text>
      <Text
        style={{
          fontSize: tokens.fontSize.md,
          color: tokens.color.textMuted,
          textAlign: 'center',
        }}
      >
        {description}
      </Text>
    </View>
  );
}
