import { tokens } from '@legible/ui';
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { authGate, routeForGate } from '../src/auth/route-target';
import { useSession } from '../src/auth/useSession';
import { toHref } from '../src/routes';

/**
 * Root route — the auth gate. Sends signed-out users to sign-in, signed-in
 * users without a completed profile to username setup, and everyone else to
 * Home (ACCEPTANCE P4o). Shows a splash while the session resolves.
 */
export default function Index() {
  const { session, profile, loading } = useSession();
  const target = routeForGate(
    authGate({ hasSession: session !== null, hasProfile: profile !== null, loading }),
  );

  if (!target) {
    return (
      <View
        testID="auth-splash"
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: tokens.color.background,
        }}
      >
        <ActivityIndicator color={tokens.color.accent} />
      </View>
    );
  }

  return <Redirect href={toHref(target)} />;
}
