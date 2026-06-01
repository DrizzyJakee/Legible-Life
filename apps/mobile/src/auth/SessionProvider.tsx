// Supabase session context. Tracks the auth session + the caller's profile so
// the router gate (app/index.tsx) can decide where to send the user, and the
// session persists across reloads via AsyncStorage (P4o).

import type { Profile } from '@legible/types';
import type { Session } from '@supabase/supabase-js';
import { createContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { fetchMe } from '../api/profile';
import { supabase } from '../lib/supabase';

export interface SessionState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

export const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // Read the caller's profile, or null when signed out / unreachable.
  async function fetchProfile(active: Session | null): Promise<Profile | null> {
    if (!active) return null;
    return fetchMe(active.access_token).catch(() => null);
  }

  useEffect(() => {
    let mounted = true;
    let pending = 0;

    // Resolve a session → its profile, holding `loading` until the profile read
    // settles. The auth gate (app/index.tsx) routes off this state, so exposing
    // a fresh session before its profile loads bounces returning users back to
    // handle setup. Both the initial read and every later auth change funnel
    // through here; `pending` drops a stale resolve that lands after a newer
    // sign-in/refresh has started.
    async function resolve(next: Session | null): Promise<void> {
      const id = ++pending;
      setSession(next);
      setLoading(true);
      const me = await fetchProfile(next);
      if (!mounted || id !== pending) return;
      setProfile(me);
      setLoading(false);
    }

    void supabase.auth.getSession().then(({ data }) => resolve(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      void resolve(next);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<SessionState>(
    () => ({
      session,
      profile,
      loading,
      refreshProfile: async () => {
        setProfile(await fetchProfile(session));
      },
    }),
    [session, profile, loading],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
