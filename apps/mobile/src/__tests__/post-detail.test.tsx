import type { PostDetail, PublicProfile } from '@legible/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import PostDetailScreen from '../../app/posts/[id]';
import { reactToComment } from '../api/engagement';
import { fetchPost } from '../api/feed';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

// Override the global expo-router mock so this screen reads a concrete id.
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'e1' }),
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/feed', () => ({ fetchPost: jest.fn() }));
jest.mock('../api/engagement', () => ({
  reactToComment: jest.fn(() => Promise.resolve({ created: true })),
  unreactToComment: jest.fn(() => Promise.resolve()),
  createComment: jest.fn(() => Promise.resolve({ id: 'new' })),
  likePost: jest.fn(() => Promise.resolve({ created: true })),
  unlikePost: jest.fn(() => Promise.resolve()),
  savePost: jest.fn(() => Promise.resolve({ created: true })),
  unsave: jest.fn(() => Promise.resolve()),
}));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedFetchPost = fetchPost as jest.MockedFunction<typeof fetchPost>;
const mockedReact = reactToComment as jest.MockedFunction<typeof reactToComment>;

function profile(id: string, username: string, displayName: string): PublicProfile {
  return {
    id,
    username,
    displayName,
    isCreator: false,
    counts: { friends: 0, following: 0, ratings: 0, lists: 0 },
  };
}
const jake = profile('u-jake', 'jake', 'Jake Miller');
const sophie = profile('u-sophie', 'sophie', 'Sophie Chen');
const alex = profile('u-alex', 'alex', 'Alex Turner');

const post: PostDetail = {
  id: 'e1',
  type: 'rating',
  actor: jake,
  createdAt: '2026-05-29T12:00:00.000Z',
  visibility: 'friends',
  payload: {
    ratingId: 'r1',
    itemId: 'i1',
    itemTitle: 'Dune: Part Two',
    category: 'movie',
    ratingValue: 4.5,
  },
  counts: { likes: 3, comments: 2, saves: 1 },
  viewerState: { liked: false, saved: false, commented: true },
  reviewText: 'Staggering sci-fi achievement.',
  likedBy: [sophie],
  friendRatings: [{ user: sophie, ratingValue: 5 }],
  comments: [
    {
      id: 'c1',
      author: sophie,
      body: 'Great pick',
      createdAt: '2026-05-29T12:05:00.000Z',
      parentCommentId: null,
      reactionCount: 2,
      viewerReacted: false,
      deleted: false,
    },
    {
      id: 'c2',
      author: alex,
      body: 'Agreed',
      createdAt: '2026-05-29T12:06:00.000Z',
      parentCommentId: 'c1',
      reactionCount: 0,
      viewerReacted: false,
      deleted: false,
    },
  ],
};

const rankingPost: PostDetail = {
  id: 'e1',
  type: 'ranking',
  actor: jake,
  createdAt: '2026-05-29T12:00:00.000Z',
  visibility: 'public',
  payload: {
    rankingId: 'rk1',
    title: 'Best Sci-Fi Movies',
    previewItemTitles: ['Dune', 'Arrival'],
    itemCount: 2,
  },
  counts: { likes: 3, comments: 0, saves: 1 },
  viewerState: { liked: false, saved: false, commented: false },
  reviewText: null,
  likedBy: [],
  friendRatings: [],
  comments: [],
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
  mockedFetchPost.mockResolvedValue(post);
});

describe('post detail (G1 / P5h)', () => {
  it('shows the full review, item, who-liked, friend-ratings, save, and rate-it-too', async () => {
    const { getByText, getByTestId } = render(withQuery(<PostDetailScreen />));
    await waitFor(() => expect(getByTestId('post-detail')).toBeTruthy());
    expect(getByText('Dune: Part Two')).toBeTruthy();
    expect(getByText('Staggering sci-fi achievement.')).toBeTruthy();
    // rating now renders as a partial-fill star row + a one-decimal label (CR7)
    expect(getByTestId('post-stars')).toBeTruthy();
    expect(getByTestId('post-stars-value').props.children).toBe('4.5');
    expect(getByTestId('liked-by')).toBeTruthy();
    expect(getByText('Liked by Sophie Chen')).toBeTruthy();
    expect(getByTestId('friend-ratings')).toBeTruthy();
    expect(getByTestId('post-save')).toBeTruthy();
    expect(getByTestId('post-rate-too')).toBeTruthy();
  });

  it('renders ranking posts as a list preview with a list-detail action', async () => {
    mockedFetchPost.mockResolvedValueOnce(rankingPost);
    const { getByText, getByTestId, queryByText } = render(withQuery(<PostDetailScreen />));
    await waitFor(() => expect(getByTestId('post-ranking-card')).toBeTruthy());
    expect(getByText('Best Sci-Fi Movies')).toBeTruthy();
    expect(getByText('2 items')).toBeTruthy();
    expect(getByText('Dune · Arrival')).toBeTruthy();
    expect(queryByText('ranking post')).toBeNull();
    fireEvent.press(getByTestId('post-view-list'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/lists/[id]', params: { id: 'rk1' } });
  });
});

describe('comment thread (G3 / G6 / P5m)', () => {
  it('renders a one-level reply under its parent', async () => {
    const { getByTestId, getByText } = render(withQuery(<PostDetailScreen />));
    await waitFor(() => expect(getByTestId('comment-c1')).toBeTruthy());
    expect(getByTestId('comment-c2')).toBeTruthy(); // the reply
    expect(getByText('Great pick')).toBeTruthy();
    expect(getByText('Agreed')).toBeTruthy();
  });

  it('toggles a per-comment heart optimistically and calls the API', async () => {
    const { getByTestId } = render(withQuery(<PostDetailScreen />));
    await waitFor(() => expect(getByTestId('heart-c1')).toBeTruthy());
    // the heart is now an Icon + reaction-count text inside the heart button
    expect(within(getByTestId('heart-c1')).getByText('2')).toBeTruthy();
    fireEvent.press(getByTestId('heart-c1'));
    await waitFor(() => expect(within(getByTestId('heart-c1')).getByText('3')).toBeTruthy());
    expect(mockedReact).toHaveBeenCalledWith('tok', 'c1');
  });
});
