import { useContext } from 'react';

import { SessionContext, type SessionState } from './SessionProvider';

/** Read the Supabase session context. Throws outside a `SessionProvider`. */
export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return ctx;
}
