import type { Href } from 'expo-router';

/**
 * The app's known routes. Expo Router regenerates its strict typed-route map
 * (`.expo/types/router.d.ts`) at dev/build time; under a bare `tsc` that map can
 * be stale, so {@link toHref} bridges our known routes to `Href` in one place.
 */
export const ROUTES = {
  root: '/',
  welcome: '/welcome',
  signIn: '/sign-in',
  signUp: '/sign-up',
  username: '/username',
  home: '/home',
  profile: '/profile',
  editProfile: '/edit-profile',
  friends: '/friends',
  blocked: '/blocked',
  rate: '/rate',
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
export type CreatePickerMode = 'rate' | 'photo';
export type ProfileNetworkKind = 'followers' | 'following';

/**
 * Bridge a known {@link AppRoute} to Expo Router's `Href`. The single controlled
 * cast lives here; at dev/build time the regenerated typed routes make this a
 * safe widening.
 */
export function toHref(route: AppRoute): Href {
  return route as unknown as Href;
}

/** Href for the post-detail route `/posts/[id]`. */
export function postHref(id: string): Href {
  return { pathname: '/posts/[id]', params: { id } } as unknown as Href;
}

/** Href for the rate-compose route `/rate`, optionally pre-filled with an item. */
export function rateHref(params?: {
  itemId: string;
  itemTitle: string;
  itemCategory?: string | undefined;
  itemSubtitle?: string | null | undefined;
  itemImageUrl?: string | null | undefined;
  ratingValue?: number | string | undefined;
  reviewText?: string | undefined;
  startPhoto?: boolean | string | undefined;
}): Href {
  if (!params) return ROUTES.rate as unknown as Href;
  const routeParams: Record<string, string> = {
    itemId: params.itemId,
    itemTitle: params.itemTitle,
  };
  if (params.itemCategory) routeParams.itemCategory = params.itemCategory;
  if (params.itemSubtitle) routeParams.itemSubtitle = params.itemSubtitle;
  if (params.itemImageUrl) routeParams.itemImageUrl = params.itemImageUrl;
  if (params.ratingValue != null) routeParams.ratingValue = String(params.ratingValue);
  if (params.reviewText) routeParams.reviewText = params.reviewText;
  if (params.startPhoto)
    routeParams.startPhoto = params.startPhoto === true ? '1' : params.startPhoto;
  return { pathname: '/rate', params: routeParams } as unknown as Href;
}

/** Href for the create item picker used by Rate Something / Photo Memory. */
export function createPickerHref(mode: CreatePickerMode): Href {
  return { pathname: '/create-picker', params: { mode } } as unknown as Href;
}

/** Href for another user's minimal profile `/profiles/[username]` (People search tap). */
export function profileHref(username: string): Href {
  return { pathname: '/profiles/[username]', params: { username } } as unknown as Href;
}

/** Href for the profile followers/following list. */
export function profileNetworkHref(username: string, kind: ProfileNetworkKind): Href {
  return { pathname: '/profile-network', params: { username, kind } } as unknown as Href;
}

/** Href for the owner's My Ratings screen, kept inside the tab shell. */
export function ratingsHref(): Href {
  return '/ratings' as unknown as Href;
}

/**
 * Href for a ranking. With an `id` it opens the real List Detail
 * (`app/lists/[id]`); with no arg it opens the Lists hub tab (the legacy
 * Lists-search tap until Step 11 rewires it to pass the id).
 */
export function listHref(id?: string): Href {
  if (!id) return '/lists' as unknown as Href;
  return { pathname: '/lists/[id]', params: { id } } as unknown as Href;
}

/** Href for the create-ranking screen `/lists/new`. */
export function listNewHref(): Href {
  return '/lists/new' as unknown as Href;
}

/** Href for the edit-ranking screen `/lists/[id]/edit`. */
export function listEditHref(id: string): Href {
  return { pathname: '/lists/[id]/edit', params: { id } } as unknown as Href;
}

/** Href for the accolades overview `/accolades` (project K5/K6). */
export function accoladesHref(): Href {
  return '/accolades' as unknown as Href;
}

/** Href for an accolade detail `/accolades/[family]` (project K4). */
export function accoladeDetailHref(family: string): Href {
  return { pathname: '/accolades/[family]', params: { family } } as unknown as Href;
}

/** Href for the notifications inbox `/notifications` (project L1/L2). */
export function notificationsHref(): Href {
  return '/notifications' as unknown as Href;
}

/** Href for the Settings screen `/settings` (project L4). */
export function settingsHref(): Href {
  return '/settings' as unknown as Href;
}
