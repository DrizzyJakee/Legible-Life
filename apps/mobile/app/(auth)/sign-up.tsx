import { tokens } from '@legible/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '../../src/auth/useAuth';
import { FormError, ScreenContainer } from '../../src/components/forms';
import { ROUTES, toHref } from '../../src/routes';
import { Button, IconButton, SocialButton, TextField } from '../../src/ui';

export default function SignUpScreen() {
  const router = useRouter();
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords must match.');
      return;
    }
    setBusy(true);
    try {
      await auth.signUpWithEmail(email, password);
      router.replace(toHref(ROUTES.root));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign up failed.');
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
            Create account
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
              color: tokens.color.textMuted,
              fontSize: tokens.fontSize.md,
              lineHeight: 22,
              textAlign: 'center',
            }}
          >
            Join Legible Life and start building your living ledger of taste.
          </Text>
        </View>
      </View>
      <TextField
        testID="sign-up-email"
        icon="mail"
        placeholder="Email address"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextField
        testID="sign-up-password"
        icon="lock"
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secure
        helperText="Password must be at least 8 characters and include a number and a special character."
      />
      <TextField
        testID="sign-up-confirm-password"
        icon="lock"
        placeholder="Confirm password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secure
      />
      <FormError message={error} />
      <Button
        testID="sign-up-submit"
        label={busy ? 'Creating...' : 'Create account'}
        disabled={busy}
        onPress={() => void submit()}
      />
      <View style={{ gap: tokens.spacing.md }}>
        <Text style={{ color: tokens.color.textMuted, textAlign: 'center' }}>Or continue with</Text>
        <View style={{ flexDirection: 'row', gap: tokens.spacing.sm }}>
          <SocialButton provider="apple" testID="sign-up-apple" disabled />
          <SocialButton provider="google" testID="sign-up-google" disabled />
          <SocialButton provider="email" testID="sign-up-email-social" disabled />
        </View>
      </View>
      <Pressable onPress={() => router.push(toHref(ROUTES.signIn))}>
        <Text style={{ color: tokens.color.textMuted, textAlign: 'center' }}>
          Already have an account? <Text style={{ color: tokens.color.link }}>Sign in</Text>
        </Text>
      </Pressable>
    </ScreenContainer>
  );
}
