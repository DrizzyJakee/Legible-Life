import { tokens } from '@legible/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '../../src/auth/useAuth';
import { FormError, ScreenContainer } from '../../src/components/forms';
import { ROUTES, toHref } from '../../src/routes';
import { Button, IconButton, SocialButton, TextField } from '../../src/ui';

export default function SignInScreen() {
  const router = useRouter();
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>): Promise<void> {
    setError(null);
    setBusy(true);
    try {
      await action();
      router.replace(toHref(ROUTES.root));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer safeTop>
      <View style={{ gap: tokens.spacing.xl }}>
        <IconButton name="chevron-left" accessibilityLabel="Back" onPress={() => router.back()} />
        <View style={{ alignItems: 'center', gap: tokens.spacing.md }}>
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.bold,
              fontSize: tokens.fontSize.xxl,
              fontWeight: tokens.fontWeight.bold,
            }}
          >
            Sign in
          </Text>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: tokens.color.accent,
            }}
          />
          <Text
            style={{
              color: tokens.color.text,
              fontFamily: tokens.fontFamily.bold,
              fontSize: tokens.fontSize.display,
              fontWeight: tokens.fontWeight.bold,
              textAlign: 'center',
            }}
          >
            Welcome back.
          </Text>
          <Text
            style={{
              color: tokens.color.textMuted,
              fontSize: tokens.fontSize.md,
              lineHeight: 22,
              textAlign: 'center',
            }}
          >
            Sign in to keep your tastes organized and up to date.
          </Text>
        </View>
      </View>
      <TextField
        testID="sign-in-email"
        icon="mail"
        placeholder="Email or username"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextField
        testID="sign-in-password"
        icon="lock"
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secure
      />
      <Text style={{ color: tokens.color.link, textAlign: 'center' }}>Forgot your password?</Text>
      <FormError message={error} />
      <Button
        testID="sign-in-submit"
        label={busy ? 'Signing in...' : 'Sign in'}
        disabled={busy}
        onPress={() => void run(() => auth.signInWithEmail(email, password))}
      />
      <View style={{ gap: tokens.spacing.md }}>
        <Text style={{ color: tokens.color.textMuted, textAlign: 'center' }}>Or continue with</Text>
        <View style={{ flexDirection: 'row', gap: tokens.spacing.sm }}>
          <SocialButton
            provider="apple"
            testID="siwa-button"
            onPress={() => void run(() => auth.signInWithApple())}
          />
          <SocialButton provider="google" testID="sign-in-google" disabled />
          <SocialButton provider="email" testID="sign-in-email-social" disabled />
        </View>
      </View>
      <Pressable onPress={() => router.push(toHref(ROUTES.signUp))}>
        <Text style={{ color: tokens.color.textMuted, textAlign: 'center' }}>
          Don't have an account? <Text style={{ color: tokens.color.link }}>Create account</Text>
        </Text>
      </Pressable>
    </ScreenContainer>
  );
}
