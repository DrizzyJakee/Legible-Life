import { tokens } from '@legible/ui';
import { useRouter } from 'expo-router';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ROUTES, toHref } from '../../src/routes';
import { BrandIllustration, Button, Logo } from '../../src/ui';

export default function WelcomeScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const horizontalPadding = tokens.spacing.xl;
  const illustrationWidth = Math.max(320, Math.min(430, width + 8));
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tokens.color.background }}
      contentContainerStyle={{
        minHeight: height,
        paddingTop: insets.top + 30,
        paddingBottom: Math.max(insets.bottom + 22, 34),
        paddingHorizontal: horizontalPadding,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ minHeight: height - insets.top - insets.bottom - 52 }}>
        <View style={{ alignItems: 'center' }}>
          <Logo variant="stacked" size={58} showDot={false} />

          <Text
            style={{
              color: tokens.color.text,
              fontFamily: 'Georgia',
              fontSize: 44,
              fontWeight: tokens.fontWeight.regular,
              lineHeight: 50,
              marginTop: tokens.spacing.xl,
              maxWidth: 330,
              textAlign: 'center',
            }}
          >
            Your living{'\n'}ledger of <Text style={{ color: tokens.color.accent }}>taste.</Text>
          </Text>
          <Text
            style={{
              color: tokens.color.textMuted,
              fontFamily: tokens.fontFamily.regular,
              fontSize: tokens.fontSize.lg,
              lineHeight: 27,
              marginTop: tokens.spacing.md,
              maxWidth: 305,
              textAlign: 'center',
            }}
          >
            Rate what you watch, read, eat, drink,{'\n'}and experience. Remember more.{'\n'}
            Choose better.
          </Text>

          <View style={{ marginHorizontal: -horizontalPadding, marginTop: tokens.spacing.md }}>
            <BrandIllustration variant="landing" width={illustrationWidth} />
          </View>
        </View>

        <View style={{ gap: tokens.spacing.md, marginTop: tokens.spacing.lg }}>
          <Button
            testID="welcome-create-account"
            label="Get started"
            onPress={() => router.push(toHref(ROUTES.signUp))}
            style={{
              backgroundColor: tokens.color.accent,
              borderRadius: tokens.radius.lg,
              paddingVertical: tokens.spacing.lg,
            }}
          />
          <Button
            testID="welcome-sign-in"
            label="Sign in"
            variant="secondary"
            onPress={() => router.push(toHref(ROUTES.signIn))}
            style={{
              borderRadius: tokens.radius.lg,
              paddingVertical: tokens.spacing.lg,
            }}
          />
        </View>
      </View>
    </ScrollView>
  );
}
