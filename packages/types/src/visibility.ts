/** Visibility values supported by Legible Life entities. */
export const VISIBILITY_VALUES = ['private', 'friends', 'public'] as const;

export type Visibility = (typeof VISIBILITY_VALUES)[number];
