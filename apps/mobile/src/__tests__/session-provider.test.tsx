// Regression: signing in must not expose a fresh session before its profile
// loads. The auth gate (app/index.tsx) routes off { session, profile, loading };
// if `loading` drops to false while the profile is still in flight, a returning
// user gets bounced to handle setup on every sign-in.

import type { Session } from '@supabase/supabase-js';
import { act, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { fetchMe } from '../api/profile';
import { SessionProvider } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

jest.mock('../api/profile', () => ({ fetchMe: jest.fn() }));

// A controllable Supabase stub: captures the auth-state callback so the test can
// emit a SIGNED_IN, and lets getSession resolve to no initial session.
jest.mock('../lib/supabase', () => {
  let authCallback: ((event: string, session: unknown) => void) | null = null;
  return {
    supabase: {
      auth: {
        getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
        onAuthStateChange: jest.fn((cb: (event: string, session: unknown) => void) => {
          authCallback = cb;
          return { data: { subscription: { unsubscribe: jest.fn() } } };
        }),
      },
    },
    __emitAuth: (event: string, session: unknown) => authCallback?.(event, session),
  };
});

const mockedFetchMe = fetchMe as jest.MockedFunction<typeof fetchMe>;
const { __emitAuth } = jest.requireMock('../lib/supabase') as {
  __emitAuth: (event: string, session: unknown) => void;
};

const fakeSession = { access_token: 'tok', user: { id: 'u1' } } as unknown as Session;

function Probe(): React.JSX.Element {
  const { loading, session, profile } = useSession();
  return <Text testID="state">{`${loading}|${session ? 'S' : '-'}|${profile ? 'P' : '-'}`}</Text>;
}

it('keeps loading=true until the profile resolves after sign-in', async () => {
  const { getByTestId } = render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  );

  // Initial read: no session → settled, signed-out.
  await waitFor(() => expect(getByTestId('state').props.children).toBe('false|-|-'));

  // Sign in; hold the profile read open so we can observe the in-flight gate.
  let resolveProfile!: (p: unknown) => void;
  mockedFetchMe.mockReturnValueOnce(
    new Promise((res) => {
      resolveProfile = res as (p: unknown) => void;
    }) as ReturnType<typeof fetchMe>,
  );
  await act(async () => {
    __emitAuth('SIGNED_IN', fakeSession);
  });

  // Session is present but the profile is still loading → the gate must see
  // loading=true (splash), NOT needs-profile.
  expect(getByTestId('state').props.children).toBe('true|S|-');

  // Profile arrives → ready.
  await act(async () => {
    resolveProfile({ id: 'p1' });
  });
  await waitFor(() => expect(getByTestId('state').props.children).toBe('false|S|P'));
});
