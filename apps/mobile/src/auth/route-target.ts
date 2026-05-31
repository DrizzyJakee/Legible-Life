import { ROUTES, type AppRoute } from '../routes';

/**
 * The auth gate: where a user sits relative to having a session + a completed
 * profile. Pure so it is unit-testable without the router or Supabase
 * (ACCEPTANCE P4o).
 */
export type AuthGate = 'loading' | 'signed-out' | 'needs-profile' | 'ready';

export function authGate(input: {
  hasSession: boolean;
  hasProfile: boolean;
  loading: boolean;
}): AuthGate {
  if (input.loading) return 'loading';
  if (!input.hasSession) return 'signed-out';
  if (!input.hasProfile) return 'needs-profile';
  return 'ready';
}

/** The route to redirect to for a gate, or `null` while loading (show a splash). */
export function routeForGate(gate: AuthGate): AppRoute | null {
  switch (gate) {
    case 'signed-out':
      return ROUTES.welcome;
    case 'needs-profile':
      return ROUTES.username;
    case 'ready':
      return ROUTES.home;
    case 'loading':
      return null;
  }
}
