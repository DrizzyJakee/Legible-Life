// The mobile analytics captor. A no-op sink until Phase 12 wires the real
// PostHog client behind the same `Captor` interface. Screens import the captor
// + emit helpers from here so there is one place to swap in Phase 12.

import { noopCaptor, type Captor } from '@legible/analytics';

export const captor: Captor = noopCaptor;

export {
  emitAccountCreated,
  emitCommentCreated,
  emitFeedSessionStarted,
  emitFirstFriendAdded,
  emitFirstListCreated,
  emitLikeCreated,
  emitListCreated,
  emitListViewToMakeMyVersion,
  emitProfileCompleted,
  emitSaveCreated,
  emitSaveFromFriendActivity,
  emitSaveFromList,
} from '@legible/analytics';
