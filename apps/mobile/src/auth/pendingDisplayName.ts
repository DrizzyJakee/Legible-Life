// Transient holder for a display name captured during Sign in with Apple.
// Apple only returns the user's full name on the FIRST authorization, at the
// moment of `AppleAuthentication.signInAsync` — long before the one-time
// profile-setup step renders. `useAuth.signInWithApple` stashes it here; the
// setup step `take`s it (read-once, then cleared) to prefill the display name.
// (signup-identity SI7. Email sign-up has no name to carry, so this stays null
// for the email path and the display name simply auto-fills from the @handle.)

let pending: string | null = null;

/** Stash a captured display name (trimmed; blank → cleared). */
export function setPendingDisplayName(name: string | null | undefined): void {
  const trimmed = name?.trim() ?? '';
  pending = trimmed.length > 0 ? trimmed : null;
}

/** Read the stashed name and clear it (consumed once by the setup step). */
export function takePendingDisplayName(): string | null {
  const value = pending;
  pending = null;
  return value;
}
