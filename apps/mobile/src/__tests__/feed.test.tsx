import type { FeedItem, FeedPage, MediaAssetPreview, PublicProfile } from '@legible/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import HomeTab from '../../app/(tabs)/home';
import { likePost } from '../api/engagement';
import { fetchFeed } from '../api/feed';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/engagement', () => ({
  likePost: jest.fn(() => Promise.resolve({ created: true })),
  unlikePost: jest.fn(() => Promise.resolve()),
  savePost: jest.fn(() => Promise.resolve({ created: true })),
  unsave: jest.fn(() => Promise.resolve()),
}));
jest.mock('../api/feed', () => ({ fetchFeed: jest.fn() }));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedFetchFeed = fetchFeed as jest.MockedFunction<typeof fetchFeed>;
const mockedLike = likePost as jest.MockedFunction<typeof likePost>;

const actor: PublicProfile = {
  id: 'aaaa1111-1111-4111-8111-111111111111',
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: true,
  counts: { friends: 0, following: 0, ratings: 0, lists: 0 },
};

function photos(n: number): MediaAssetPreview[] {
  return Array.from({ length: n }, (_v, i) => ({ id: `p${i}`, url: `https://cdn/x${i}.jpg` }));
}

function ratingItem(id: string, title: string, photoCount: number): FeedItem {
  return {
    id,
    type: 'rating',
    actor,
    createdAt: '2026-05-29T12:00:00.000Z',
    visibility: 'friends',
    payload: {
      ratingId: `r-${id}`,
      itemId: `i-${id}`,
      itemTitle: title,
      category: 'movie',
      ratingValue: 4.5,
    },
    ...(photoCount > 0 ? { mediaPreview: photos(photoCount) } : {}),
    counts: { likes: 2, comments: 1, saves: 0 },
    viewerState: { liked: false, saved: false, commented: false },
  };
}

const friendsPage: FeedPage = {
  items: [
    ratingItem('e1', 'Dune: Part Two', 1),
    ratingItem('e2', 'Past Lives', 2),
    ratingItem('e3', 'Inception', 4),
    {
      id: 'e4',
      type: 'ranking',
      actor,
      createdAt: '2026-05-29T11:00:00.000Z',
      visibility: 'public',
      payload: {
        rankingId: 'rk1',
        title: 'Best Sci-Fi Movies',
        previewItemTitles: ['Dune'],
        itemCount: 5,
      },
      counts: { likes: 5, comments: 0, saves: 3 },
      viewerState: { liked: false, saved: false, commented: false },
    },
    {
      id: 'e5',
      type: 'accolade',
      actor,
      createdAt: '2026-05-29T10:00:00.000Z',
      visibility: 'public',
      payload: { accoladeKey: 'movie_critic_l1', name: 'Movie Critic', level: 1 },
      counts: { likes: 1, comments: 0, saves: 0 },
      viewerState: { liked: false, saved: false, commented: false },
    },
  ],
  nextCursor: null,
};

const fypPage: FeedPage = {
  items: [
    {
      ...ratingItem('f1', 'Severance', 0),
      fypScore: {
        total: 0.72,
        interestMatch: 1,
        engagementVelocity: 0.3,
        tasteSimilarity: 1,
        recency: 0.9,
        diversityBonus: 0.1,
        seenPenalty: 0,
        blockedAuthorPenalty: 0,
      },
    },
  ],
  nextCursor: null,
};

function withQuery(node: ReactNode): React.JSX.Element {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedUseSession.mockReturnValue({
    session: { access_token: 'tok' } as unknown as NonNullable<SessionState['session']>,
    profile: null,
    loading: false,
    refreshProfile: jest.fn(async () => {}),
  });
  mockedFetchFeed.mockImplementation((_token, tab) =>
    Promise.resolve(tab === 'fyp' ? fypPage : friendsPage),
  );
});

describe('Home feed (F1)', () => {
  it('renders exactly Friends / Following / FYP tabs and no category chips', () => {
    const { getByTestId, queryByTestId } = render(withQuery(<HomeTab />));
    expect(getByTestId('seg-friends')).toBeTruthy();
    expect(getByTestId('seg-following')).toBeTruthy();
    expect(getByTestId('seg-fyp')).toBeTruthy();
    // no category-filter chip surfaces (locked navigation)
    expect(queryByTestId('seg-movie')).toBeNull();
    expect(queryByTestId('chip-movies')).toBeNull();
  });
});

describe('feed card types + photo layouts (F5)', () => {
  it('renders rating, list, and accolade cards', async () => {
    const { getByText, getByTestId } = render(withQuery(<HomeTab />));
    await waitFor(() => expect(getByTestId('feed-card-e1')).toBeTruthy());
    expect(getByText('Dune: Part Two')).toBeTruthy();
    // Home card shows stars plus the exact numeric value.
    expect(getByTestId('feed-rating-e1-stars')).toBeTruthy();
    expect(getByTestId('feed-rating-e2-stars')).toBeTruthy();
    expect(getByTestId('feed-rating-e3-stars')).toBeTruthy();
    expect(getByTestId('feed-rating-e1-value').props.children).toBe('4.5');
    // ranking + accolade cards now use Icon glyphs (no emoji) beside plain titles
    expect(getByText('Best Sci-Fi Movies')).toBeTruthy();
    expect(getByText('Earned Movie Critic')).toBeTruthy();
  });

  it('renders single / 2-up / 3+-with-+N photo layouts', async () => {
    const { getByTestId, getByText } = render(withQuery(<HomeTab />));
    await waitFor(() => expect(getByTestId('photo-grid-single')).toBeTruthy());
    expect(getByTestId('photo-grid-2up')).toBeTruthy();
    expect(getByTestId('photo-grid-plus')).toBeTruthy();
    expect(getByText('+1')).toBeTruthy(); // 4 photos → first 3 + "+1" overlay
  });
});

describe('FYP feed presentation', () => {
  it('does not expose the internal score breakdown on the FYP tab', async () => {
    const { getByTestId, queryByTestId, queryByText } = render(withQuery(<HomeTab />));
    fireEvent.press(getByTestId('seg-fyp'));
    await waitFor(() => expect(getByTestId('feed-card-f1')).toBeTruthy());
    expect(queryByTestId('fyp-explainer-f1')).toBeNull();
    expect(queryByText('taste_similarity')).toBeNull();
    expect(queryByText(/FYP score/)).toBeNull();
  });
});

describe('optimistic like (G2 client)', () => {
  it('calls likePost when a card is liked', async () => {
    const { getByTestId } = render(withQuery(<HomeTab />));
    await waitFor(() => expect(getByTestId('like-e1')).toBeTruthy());
    fireEvent.press(getByTestId('like-e1'));
    await waitFor(() => expect(mockedLike).toHaveBeenCalledWith('tok', 'e1'));
  });
});
