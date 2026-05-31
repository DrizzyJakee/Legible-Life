// Sign in with Apple → Supabase id-token exchange. Decoupled from both
// `expo-apple-authentication` and the concrete Supabase client so it is
// unit-testable with plain fakes (ACCEPTANCE P4b, automated half). The native
// credential request + the real client are injected by the call site
// (src/auth/useAuth.ts).

/** The subset of an Apple credential we need (identity token). */
export interface AppleCredentialLike {
  identityToken: string | null;
}

export type RequestAppleCredential = () => Promise<AppleCredentialLike>;

/** The subset of `supabase.auth` we need: id-token sign-in. */
export interface IdTokenSignIn {
  signInWithIdToken(credentials: {
    provider: 'apple';
    token: string;
  }): Promise<{ error: { message: string } | null }>;
}

/**
 * Request an Apple identity token, then exchange it with Supabase. Throws if
 * Apple returns no token or the exchange fails.
 */
export async function signInWithApple(
  auth: IdTokenSignIn,
  requestCredential: RequestAppleCredential,
): Promise<void> {
  const credential = await requestCredential();
  if (!credential.identityToken) {
    throw new Error('Apple did not return an identity token.');
  }
  const { error } = await auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
  });
  if (error) throw new Error(error.message);
}
