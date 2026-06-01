import { fireEvent, render } from '@testing-library/react-native';

import WelcomeScreen from '../../app/(auth)/welcome';
import Index from '../../app/index';
import { authGate, routeForGate } from '../auth/route-target';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';
import { ROUTES } from '../routes';

// Mock the session hook so <Index/> never touches Supabase. jest hoists this
// above the imports, so `useSession` resolves to the mock (the real provider +
// client are never loaded).
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;

function sessionState(overrides: Partial<SessionState>): SessionState {
  return {
    session: null,
    profile: null,
    loading: false,
    refreshProfile: async () => {},
    ...overrides,
  };
}

const fakeSession = { access_token: 'tok' } as unknown as NonNullable<SessionState['session']>;
const fakeProfile = { id: 'p1' } as unknown as NonNullable<SessionState['profile']>;

describe('authGate (P4o)', () => {
  it('is loading while the session resolves', () => {
    expect(authGate({ hasSession: false, hasProfile: false, loading: true })).toBe('loading');
  });
  it('is signed-out with no session', () => {
    expect(authGate({ hasSession: false, hasProfile: false, loading: false })).toBe('signed-out');
  });
  it('needs a profile when signed in without one', () => {
    expect(authGate({ hasSession: true, hasProfile: false, loading: false })).toBe('needs-profile');
  });
  it('is ready with a session + profile', () => {
    expect(authGate({ hasSession: true, hasProfile: true, loading: false })).toBe('ready');
  });
});

describe('routeForGate (P4o)', () => {
  it('maps each gate to its route', () => {
    expect(routeForGate('signed-out')).toBe(ROUTES.welcome);
    expect(routeForGate('needs-profile')).toBe(ROUTES.username);
    expect(routeForGate('ready')).toBe(ROUTES.home);
    expect(routeForGate('loading')).toBeNull();
  });
});

describe('Index auth-gated routing (P4o)', () => {
  it('redirects a signed-out user to sign-in', () => {
    mockedUseSession.mockReturnValue(sessionState({ session: null, profile: null }));
    const { getByTestId } = render(<Index />);
    expect(getByTestId('redirect').props.children).toBe(ROUTES.welcome);
  });

  it('redirects a signed-in user without a profile to username setup', () => {
    mockedUseSession.mockReturnValue(sessionState({ session: fakeSession, profile: null }));
    const { getByTestId } = render(<Index />);
    expect(getByTestId('redirect').props.children).toBe(ROUTES.username);
  });

  it('redirects a fully set-up user to Home', () => {
    mockedUseSession.mockReturnValue(sessionState({ session: fakeSession, profile: fakeProfile }));
    const { getByTestId } = render(<Index />);
    expect(getByTestId('redirect').props.children).toBe(ROUTES.home);
  });

  it('shows a splash (no redirect) while loading', () => {
    mockedUseSession.mockReturnValue(sessionState({ loading: true }));
    const { getByTestId, queryByTestId } = render(<Index />);
    expect(getByTestId('auth-splash')).toBeTruthy();
    expect(queryByTestId('redirect')).toBeNull();
  });
});

describe('Welcome screen (U17)', () => {
  it('renders the branded landing page CTAs', () => {
    const { getByTestId, getByText } = render(<WelcomeScreen />);
    expect(getByText(/Your living/)).toBeTruthy();
    expect(getByText(/Rate what you watch/)).toBeTruthy();
    expect(getByTestId('welcome-create-account')).toBeTruthy();
    expect(getByTestId('welcome-sign-in')).toBeTruthy();
  });

  it('routes the Sign in CTA to the sign-in screen', () => {
    const router = jest.requireMock('expo-router').useRouter() as { push: jest.Mock };
    router.push.mockClear();

    const { getByTestId } = render(<WelcomeScreen />);
    fireEvent.press(getByTestId('welcome-sign-in'));

    expect(router.push).toHaveBeenCalledWith(ROUTES.signIn);
  });

  it('routes the Get started CTA to the sign-up screen', () => {
    const router = jest.requireMock('expo-router').useRouter() as { push: jest.Mock };
    router.push.mockClear();

    const { getByTestId } = render(<WelcomeScreen />);
    fireEvent.press(getByTestId('welcome-create-account'));

    expect(router.push).toHaveBeenCalledWith(ROUTES.signUp);
  });
});
