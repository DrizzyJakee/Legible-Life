import { signInWithApple, type IdTokenSignIn } from '../auth/apple';
import { setPendingDisplayName, takePendingDisplayName } from '../auth/pendingDisplayName';

describe('signInWithApple (P4b — automated half)', () => {
  it('exchanges the Apple identity token via the Supabase id-token sign-in', async () => {
    const signInWithIdToken = jest.fn(async () => ({ error: null }));
    const auth: IdTokenSignIn = { signInWithIdToken };

    await signInWithApple(auth, async () => ({ identityToken: 'apple-token-123' }));

    expect(signInWithIdToken).toHaveBeenCalledTimes(1);
    expect(signInWithIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-token-123' });
  });

  it('throws and does not call Supabase when Apple returns no identity token', async () => {
    const signInWithIdToken = jest.fn(async () => ({ error: null }));
    const auth: IdTokenSignIn = { signInWithIdToken };

    await expect(signInWithApple(auth, async () => ({ identityToken: null }))).rejects.toThrow(
      /identity token/i,
    );
    expect(signInWithIdToken).not.toHaveBeenCalled();
  });

  it('propagates a Supabase sign-in error', async () => {
    const signInWithIdToken = jest.fn(async () => ({ error: { message: 'invalid token' } }));
    const auth: IdTokenSignIn = { signInWithIdToken };

    await expect(signInWithApple(auth, async () => ({ identityToken: 'x' }))).rejects.toThrow(
      'invalid token',
    );
  });
});

describe('pendingDisplayName (signup-identity SI7 — Apple-name carry)', () => {
  beforeEach(() => {
    takePendingDisplayName(); // clear any prior value
  });

  it('stashes a name and yields it once (read-then-clear)', () => {
    setPendingDisplayName('  Jake Askin  ');
    expect(takePendingDisplayName()).toBe('Jake Askin'); // trimmed
    expect(takePendingDisplayName()).toBeNull(); // consumed
  });

  it('treats blank / nullish as no pending name', () => {
    setPendingDisplayName('   ');
    expect(takePendingDisplayName()).toBeNull();
    setPendingDisplayName(null);
    expect(takePendingDisplayName()).toBeNull();
  });
});
