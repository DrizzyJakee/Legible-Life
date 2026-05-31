// Auth actions: email sign-in/up, Sign in with Apple, sign-out. Emits the
// `account_created` activation event (O2) through the mobile captor. The SIWA
// token exchange delegates to the unit-tested `signInWithApple` wrapper.

import * as AppleAuthentication from 'expo-apple-authentication';

import { captor, emitAccountCreated } from '../analytics/captor';
import { fetchMe } from '../api/profile';
import { supabase } from '../lib/supabase';

import { signInWithApple } from './apple';
import { setPendingDisplayName } from './pendingDisplayName';

export interface AuthActions {
  signInWithEmail(email: string, password: string): Promise<void>;
  signUpWithEmail(email: string, password: string): Promise<void>;
  signInWithApple(): Promise<void>;
  signOut(): Promise<void>;
}

export function useAuth(): AuthActions {
  return {
    async signInWithEmail(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },

    async signUpWithEmail(email, password) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
      emitAccountCreated(captor, { method: 'email' });
    },

    async signInWithApple() {
      await signInWithApple(supabase.auth, async () => {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });
        // Apple only returns the full name on the first authorization — stash it so
        // the one-time profile-setup step can prefill the display name (SI7).
        const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
          .filter((part): part is string => Boolean(part))
          .join(' ');
        setPendingDisplayName(fullName);
        return { identityToken: credential.identityToken };
      });
      // `account_created` must fire once per user (O2 / P4t). Apple's id-token
      // exchange both creates and signs in, so emit only when there is no
      // profile yet — a genuinely new account that has not completed onboarding.
      // A returning Apple user (already has a profile) must not re-fire it.
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        const existing = await fetchMe(token).catch(() => null);
        if (!existing) emitAccountCreated(captor, { method: 'apple' });
      }
    },

    async signOut() {
      await supabase.auth.signOut();
    },
  };
}
