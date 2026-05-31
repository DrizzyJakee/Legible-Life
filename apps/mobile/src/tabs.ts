import type { Visibility } from '@legible/types';
import { VisibilitySchema } from '@legible/validators';

import type { IconName } from './ui';

/**
 * Single source of truth for the locked five-tab nav. ACCEPTANCE P1f
 * asserts that exactly these labels render in this order. Both the
 * `(tabs)/_layout.tsx` and the tab-shell render test consume this array.
 *
 * `route` matches the file name under `app/(tabs)/` (Expo Router file-based
 * routing). `label` is the user-visible tab title. `icon` is the design-system
 * glyph drawn in the bottom bar (the center `plus` slot renders the FAB).
 */
export const TABS = [
  { route: 'home', label: 'Home', icon: 'home' },
  { route: 'search', label: 'Search', icon: 'search' },
  { route: 'plus', label: '+', icon: 'plus' },
  { route: 'lists', label: 'Lists', icon: 'lists' },
  { route: 'profile', label: 'Profile', icon: 'profile' },
] as const satisfies ReadonlyArray<{ route: string; label: string; icon: IconName }>;

export type TabRoute = (typeof TABS)[number]['route'];

/**
 * Phase 1 demonstrates cross-workspace consumption of `@legible/types` and
 * `@legible/validators` (ACCEPTANCE P1t). The placeholder rate-flow
 * default visibility — used when the user opens the not-yet-built `+` tab
 * — comes from the shared types/validators layer.
 */
const DEFAULT_RATE_VISIBILITY: Visibility = 'friends';
export const PLACEHOLDER_DEFAULT_VISIBILITY = VisibilitySchema.parse(DEFAULT_RATE_VISIBILITY);
