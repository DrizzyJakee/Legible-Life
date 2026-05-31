import { tokens } from '@legible/ui';
import { UsernameSchema } from '@legible/validators';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { checkUsernameAvailable, updateProfile } from '../../src/api/profile';
import { takePendingDisplayName } from '../../src/auth/pendingDisplayName';
import { useSession } from '../../src/auth/useSession';
import { FormError, ScreenContainer } from '../../src/components/forms';
import { ROUTES, toHref } from '../../src/routes';
import { Button, TextField } from '../../src/ui';

type Availability = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

export default function UsernameScreen() {
  const router = useRouter();
  const { session, refreshProfile } = useSession();
  const token = session?.access_token;
  const [username, setUsername] = useState('');
  // Display name is optional and auto-fills from the @handle until the user edits it
  // directly; seeded from a name carried over from Sign in with Apple (SI7).
  const [displayName, setDisplayName] = useState<string>(() => takePendingDisplayName() ?? '');
  const [displayTouched, setDisplayTouched] = useState(false);
  const [availability, setAvailability] = useState<Availability>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Debounced @handle availability (SI3): validates format locally, then asks the server
  // (which excludes the caller's own handle and never emits profile_viewed).
  useEffect(() => {
    if (username.length === 0) {
      setAvailability('idle');
      return;
    }
    if (!UsernameSchema.safeParse(username).success) {
      setAvailability('invalid');
      return;
    }
    setAvailability('checking');
    const handle = username;
    const timer = setTimeout(() => {
      if (!token) return;
      void checkUsernameAvailable(token, handle)
        .then((r) => setAvailability(r.available ? 'available' : 'taken'))
        .catch(() => setAvailability('idle'));
    }, 350);
    return () => clearTimeout(timer);
  }, [username, token]);

  function onChangeHandle(text: string): void {
    const next = text.toLowerCase().replace(/^@+/, '');
    setUsername(next);
    if (!displayTouched) setDisplayName(next); // auto-fill until the user edits it
  }

  async function submit(): Promise<void> {
    setError(null);
    if (!UsernameSchema.safeParse(username).success) {
      setError('Username must be 3–20 characters of a–z, 0–9, or _.');
      return;
    }
    if (availability === 'taken') {
      setError('That username is taken.');
      return;
    }
    if (!session) {
      setError('Your session expired. Please sign in again.');
      return;
    }
    setBusy(true);
    try {
      const trimmedDisplay = displayName.trim();
      await updateProfile(session.access_token, {
        username,
        // Optional: when blank, the server defaults display_name to the @handle (SI5).
        ...(trimmedDisplay.length > 0 ? { displayName: trimmedDisplay } : {}),
      });
      await refreshProfile();
      router.replace(toHref(ROUTES.home));
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not save your profile.';
      if (/taken/i.test(message)) {
        setAvailability('taken');
        setError('That username is taken.');
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  const availabilityText =
    availability === 'checking'
      ? 'Checking availability…'
      : availability === 'available'
        ? 'Available'
        : availability === 'taken'
          ? 'Taken'
          : '';
  const availabilityColor =
    availability === 'available'
      ? tokens.color.text
      : availability === 'taken'
        ? tokens.color.accent
        : tokens.color.textMuted;

  return (
    <ScreenContainer safeTop>
      <View style={{ alignItems: 'center', gap: tokens.spacing.md }}>
        <Text
          style={{
            color: tokens.color.text,
            fontFamily: tokens.fontFamily.bold,
            fontSize: tokens.fontSize.xxl,
            fontWeight: tokens.fontWeight.bold,
            textAlign: 'center',
          }}
        >
          Finish your profile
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
          Pick a unique @handle. Your display name is optional — it defaults to your handle.
        </Text>
      </View>
      <TextField
        testID="username-field"
        icon="at"
        placeholder="Username"
        value={username}
        onChangeText={onChangeHandle}
        autoCapitalize="none"
        autoCorrect={false}
        helperText="Lowercase letters, numbers, and underscores only."
      />
      {availabilityText.length > 0 ? (
        <Text
          testID="username-availability"
          style={{ color: availabilityColor, fontSize: tokens.fontSize.sm }}
        >
          {availabilityText}
        </Text>
      ) : null}
      <TextField
        testID="display-name-field"
        icon="person"
        placeholder="Display name (optional)"
        value={displayName}
        onChangeText={(t) => {
          setDisplayTouched(true);
          setDisplayName(t);
        }}
      />
      <FormError message={error} />
      <Button
        testID="username-submit"
        label={busy ? 'Saving...' : 'Continue'}
        disabled={busy || availability === 'taken' || availability === 'invalid'}
        onPress={() => void submit()}
      />
    </ScreenContainer>
  );
}
