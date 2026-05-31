import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import UsernameScreen from '../../app/(auth)/username';
import ProfileTab from '../../app/(tabs)/profile';
import EditProfileScreen from '../../app/edit-profile';
import PublicProfileScreen from '../../app/profiles/[username]';
import {
  checkUsernameAvailable,
  fetchProfileActivity,
  fetchProfileView,
  updateProfile,
  updateTasteTags,
} from '../api/profile';
import { setPendingDisplayName } from '../auth/pendingDisplayName';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

// jest hoists these above the imports; `mock`-prefixed names may be referenced.
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockSignOut = jest.fn(() => Promise.resolve());
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: jest.fn(),
    navigate: jest.fn(),
  }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../auth/useAuth', () => ({ useAuth: jest.fn(() => ({ signOut: mockSignOut })) }));
jest.mock('../api/profile', () => ({
  fetchProfileView: jest.fn(),
  fetchProfileActivity: jest.fn(),
  updateTop5: jest.fn(() => Promise.resolve({ ok: true })),
  updateTasteTags: jest.fn(() => Promise.resolve({ ok: true, tags: [] })),
  updateProfile: jest.fn(() => Promise.resolve({})),
  checkUsernameAvailable: jest.fn(() => Promise.resolve({ available: true, valid: true })),
  fetchPublicProfile: jest.fn(),
  fetchMe: jest.fn(),
}));
jest.mock('../api/search', () => ({
  searchTab: jest.fn(() => Promise.resolve({ results: [], sparse: false })),
}));
jest.mock('../api/social', () => ({ follow: jest.fn(), requestFriend: jest.fn() }));
jest.mock('../api/media', () => ({ uploadImageAsset: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedFetchView = fetchProfileView as jest.MockedFunction<typeof fetchProfileView>;
const mockedFetchActivity = fetchProfileActivity as jest.MockedFunction<
  typeof fetchProfileActivity
>;
const mockedUpdateTasteTags = updateTasteTags as jest.MockedFunction<typeof updateTasteTags>;
const mockedUpdateProfile = updateProfile as jest.MockedFunction<typeof updateProfile>;
const mockedCheckUsername = checkUsernameAvailable as jest.MockedFunction<
  typeof checkUsernameAvailable
>;

const PUBLIC = {
  id: 'p1',
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: true,
  counts: { friends: 0, following: 0, ratings: 0, lists: 0 },
};

const SUMMARY = {
  id: 'l1',
  title: 'Best Pizza',
  creator: PUBLIC,
  previewItems: [],
  visibility: 'public' as const,
  counts: { saves: 1, comments: 0, shares: 0 },
};

function fullView(overrides: Record<string, unknown> = {}): any {
  return {
    id: 'p1',
    username: 'jake',
    displayName: 'Jake Miller',
    isCreator: true,
    isOwnProfile: true,
    counts: { ratings: 48, reviews: 12, lists: 5, followers: 30, following: 30, friends: 12 },
    tasteTags: ['Cinematic'],
    top5: [
      {
        surface: 'movies',
        label: 'Movies',
        curated: false,
        items: [
          { itemId: 'i1', title: 'Inception', category: 'movie', ratingValue: 5, position: 1 },
        ],
      },
      { surface: 'albums', label: 'Albums', curated: false, items: [] },
      { surface: 'books', label: 'Books', curated: false, items: [] },
      { surface: 'restaurants', label: 'Restaurants', curated: false, items: [] },
      { surface: 'date_spots', label: 'Date Spots', curated: false, items: [] },
    ],
    topGenres: [{ label: 'Sci-Fi', pct: 100, kind: 'tag' }],
    featuredLists: [],
    lists: [],
    accolades: [],
    ...overrides,
  };
}

function emptyView(): any {
  return {
    id: 'p9',
    username: 'newbie',
    displayName: 'New Bie',
    isCreator: false,
    isOwnProfile: false,
    counts: { ratings: 0, reviews: 0, lists: 0, followers: 0, following: 0, friends: 0 },
    tasteTags: [],
    top5: [
      { surface: 'movies', label: 'Movies', curated: false, items: [] },
      { surface: 'albums', label: 'Albums', curated: false, items: [] },
      { surface: 'books', label: 'Books', curated: false, items: [] },
      { surface: 'restaurants', label: 'Restaurants', curated: false, items: [] },
      { surface: 'date_spots', label: 'Date Spots', curated: false, items: [] },
    ],
    topGenres: [],
    featuredLists: [],
    lists: [],
    accolades: [],
  };
}

function ownSession(): SessionState {
  return {
    session: { access_token: 'tok' } as unknown as NonNullable<SessionState['session']>,
    profile: {
      id: 'p1',
      username: 'jake',
      display_name: 'Jake Miller',
      bio: null,
      avatar_url: null,
      location_label: null,
      default_visibility: 'friends',
      is_creator: true,
      created_at: '',
      updated_at: '',
    } as NonNullable<SessionState['profile']>,
    loading: false,
    refreshProfile: jest.fn(async () => {}),
  };
}

function withQuery(node: ReactNode): React.JSX.Element {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockedUseSession.mockReturnValue(ownSession());
  mockedFetchView.mockResolvedValue(fullView());
  mockedFetchActivity.mockResolvedValue({ items: [], nextCursor: null } as never);
});

describe('Own profile surface (P8j / P8k)', () => {
  it('renders the header, stats row, tabs, and owner affordances', async () => {
    const { findByTestId, getByText, getByTestId } = render(withQuery(<ProfileTab />));
    await findByTestId('profile-identity');
    // header
    expect(getByText('Jake Miller')).toBeTruthy();
    expect(getByText('@jake')).toBeTruthy();
    // stats row (Ratings / Reviews / Lists / Followers) — by testID ("Lists"
    // also appears as a tab label, so getByText would be ambiguous).
    for (const label of ['Ratings', 'Reviews', 'Lists', 'Followers']) {
      expect(getByTestId(`profile-stat-${label}`)).toBeTruthy();
    }
    // the four locked tabs, in order
    for (const key of ['top5', 'lists', 'activity', 'accolades'] as const) {
      expect(getByTestId(`profile-tab-${key}`)).toBeTruthy();
    }
    // tab labels render (the unambiguous ones; "Lists" collides with the stat label)
    expect(getByText('Top 5s')).toBeTruthy();
    expect(getByText('Activity')).toBeTruthy();
    expect(getByText('Accolades')).toBeTruthy();
    // owner affordances
    expect(getByTestId('edit-profile-button')).toBeTruthy();
    expect(getByTestId('friends-button')).toBeTruthy();
    expect(getByTestId('sign-out-button')).toBeTruthy();
  });

  it('signs out and leaves the protected tab shell for the landing page', async () => {
    const { findByTestId, getByTestId } = render(withQuery(<ProfileTab />));
    await findByTestId('profile-identity');
    fireEvent.press(getByTestId('sign-out-button'));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/welcome');
  });
});

describe('Top 5 cards + Top Genres (P8l / P8q)', () => {
  it('shows the five cards incl. Date Spots, with the owner curate affordance', async () => {
    const { findByTestId, getByTestId, getByText } = render(withQuery(<ProfileTab />));
    await findByTestId('top5-card-movies');
    expect(getByTestId('top5-card-date_spots')).toBeTruthy();
    expect(getByText('Top 5 Date Spots')).toBeTruthy();
    expect(getByText('Inception')).toBeTruthy();
    // owner sees the curate affordance per surface
    expect(getByTestId('top5-edit-movies')).toBeTruthy();
  });

  it('renders Top Genres chips with stable percentages across re-render', async () => {
    const { findByTestId, getByText, rerender } = render(withQuery(<ProfileTab />));
    await findByTestId('genre-chip-Sci-Fi');
    expect(getByText('Sci-Fi 100%')).toBeTruthy();
    rerender(withQuery(<ProfileTab />));
    expect(getByText('Sci-Fi 100%')).toBeTruthy();
  });
});

describe('Featured strip + taste tags (P8n / P8m)', () => {
  it('renders the featured-lists strip when present', async () => {
    mockedFetchView.mockResolvedValue(fullView({ featuredLists: [SUMMARY], lists: [SUMMARY] }));
    const { findByTestId, getByTestId } = render(withQuery(<ProfileTab />));
    await findByTestId('featured-strip');
    expect(getByTestId('list-card-l1')).toBeTruthy();
  });

  it('owner can edit + save taste tags (PATCH /me/taste-tags)', async () => {
    const { findByTestId, getByTestId } = render(withQuery(<ProfileTab />));
    await findByTestId('edit-taste-tags');
    fireEvent.press(getByTestId('edit-taste-tags'));
    fireEvent.press(getByTestId('taste-toggle-Adventurous'));
    fireEvent.press(getByTestId('save-taste-tags'));
    await waitFor(() => expect(mockedUpdateTasteTags).toHaveBeenCalled());
    const tags = mockedUpdateTasteTags.mock.calls[0]?.[1]?.tags ?? [];
    expect(tags).toContain('Adventurous');
  });
});

describe('Lists / Activity / Accolades tabs (P8n / P8o / P8p)', () => {
  it('Activity tab lazy-loads feed cards', async () => {
    mockedFetchActivity.mockResolvedValue({
      items: [
        {
          id: 'ev1',
          type: 'rating',
          actor: PUBLIC,
          createdAt: new Date().toISOString(),
          visibility: 'public',
          payload: {
            ratingId: 'r1',
            itemId: 'i1',
            itemTitle: 'Inception',
            category: 'movie',
            ratingValue: 5,
          },
          counts: { likes: 0, comments: 0, saves: 0 },
          viewerState: { liked: false, saved: false, commented: false },
        },
      ],
      nextCursor: null,
    } as never);
    const { findByTestId, getByTestId } = render(withQuery(<ProfileTab />));
    await findByTestId('profile-identity');
    fireEvent.press(getByTestId('profile-tab-activity'));
    await findByTestId('feed-card-ev1');
  });

  it('Accolades tab shows the earned grid and links a badge to the detail (P8p / P9m)', async () => {
    mockedFetchView.mockResolvedValue(
      fullView({
        accolades: [{ key: 'movie_critic_l1', name: 'Movie Critic', level: 1, earned: true }],
      }),
    );
    const { findByTestId, getByTestId } = render(withQuery(<ProfileTab />));
    await findByTestId('profile-identity');
    fireEvent.press(getByTestId('profile-tab-accolades'));
    expect(getByTestId('accolade-movie_critic_l1')).toBeTruthy();
    // Owner badge → accolade detail, with the family derived from the key (P9m).
    fireEvent.press(getByTestId('accolade-movie_critic_l1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/accolades/[family]',
      params: { family: 'movie_critic' },
    });
  });
});

describe('Other-user profile (P8l visitor)', () => {
  it('renders read-only (no curate affordance) with Follow / Add-Friend', async () => {
    mockParams = { username: 'sophie' };
    mockedUseSession.mockReturnValue({ ...ownSession(), profile: null });
    mockedFetchView.mockResolvedValue(
      fullView({ id: 'p2', username: 'sophie', isOwnProfile: false }),
    );
    const { findByTestId, getByTestId, queryByTestId } = render(withQuery(<PublicProfileScreen />));
    await findByTestId('profile-identity');
    expect(getByTestId('profile-follow')).toBeTruthy();
    expect(getByTestId('profile-add-friend')).toBeTruthy();
    // a visitor must NOT see the owner curate / taste-edit affordances
    expect(queryByTestId('top5-edit-movies')).toBeNull();
    expect(queryByTestId('edit-taste-tags')).toBeNull();
  });
});

describe('B5 — empty other-user profile collapses gracefully (P8r)', () => {
  it('renders every section empty-safe with no crash', async () => {
    mockParams = { username: 'newbie' };
    mockedUseSession.mockReturnValue({ ...ownSession(), profile: null });
    mockedFetchView.mockResolvedValue(emptyView());
    const { findByTestId, getByTestId, queryByTestId } = render(withQuery(<PublicProfileScreen />));
    await findByTestId('profile-identity');
    // empty Top 5 cards still render with placeholders
    expect(getByTestId('top5-empty-movies')).toBeTruthy();
    // no genres / featured / taste sections for an empty visitor view
    expect(queryByTestId('genre-chip-Sci-Fi')).toBeNull();
    expect(queryByTestId('featured-strip')).toBeNull();
    expect(queryByTestId('edit-taste-tags')).toBeNull();
    // Lists / Activity / Accolades tabs show empty states
    fireEvent.press(getByTestId('profile-tab-lists'));
    expect(getByTestId('lists-empty')).toBeTruthy();
    fireEvent.press(getByTestId('profile-tab-activity'));
    await findByTestId('activity-empty');
    fireEvent.press(getByTestId('profile-tab-accolades'));
    expect(getByTestId('accolades-empty')).toBeTruthy();
  });
});

describe('Edit profile (P4d)', () => {
  it('submits the edited fields via PATCH /me/profile', async () => {
    mockedUseSession.mockReturnValue(ownSession());
    const { getByDisplayValue, getByTestId } = render(<EditProfileScreen />);
    fireEvent.changeText(getByDisplayValue('Jake Miller'), 'Jake M.');
    fireEvent.press(getByTestId('visibility-public'));
    fireEvent.press(getByTestId('save-profile-button'));
    await waitFor(() =>
      expect(mockedUpdateProfile).toHaveBeenCalledWith('tok', {
        displayName: 'Jake M.',
        bio: null,
        defaultVisibility: 'public',
      }),
    );
  });

  it('SI9 — changing the @handle shows availability and persists the new handle', async () => {
    mockedUseSession.mockReturnValue(ownSession());
    mockedCheckUsername.mockResolvedValueOnce({ available: true, valid: true });
    const { getByTestId, getByText } = render(<EditProfileScreen />);
    fireEvent.changeText(getByTestId('edit-username-field'), 'jakenew');
    await waitFor(() => expect(getByText('Available')).toBeTruthy());
    fireEvent.press(getByTestId('save-profile-button'));
    await waitFor(() =>
      expect(mockedUpdateProfile).toHaveBeenCalledWith('tok', {
        displayName: 'Jake Miller',
        bio: null,
        defaultVisibility: 'friends',
        username: 'jakenew',
      }),
    );
  });

  it('SI9 — a 409 on the new handle surfaces as "That username is taken."', async () => {
    mockedUseSession.mockReturnValue(ownSession());
    mockedUpdateProfile.mockRejectedValueOnce(new Error('That username is taken.'));
    const { getByTestId, getByText } = render(<EditProfileScreen />);
    fireEvent.changeText(getByTestId('edit-username-field'), 'jakenew');
    fireEvent.press(getByTestId('save-profile-button'));
    await waitFor(() => expect(getByText('That username is taken.')).toBeTruthy());
  });
});

describe('profile setup step (signup-identity)', () => {
  it('SI4 — display name auto-fills from the @handle until the user edits it', () => {
    const { getByTestId } = render(<UsernameScreen />);
    fireEvent.changeText(getByTestId('username-field'), 'Jakey'); // lowercased
    expect(getByTestId('username-field').props.value).toBe('jakey');
    expect(getByTestId('display-name-field').props.value).toBe('jakey');
    // editing the display name directly stops the auto-fill
    fireEvent.changeText(getByTestId('display-name-field'), 'Jake A');
    fireEvent.changeText(getByTestId('username-field'), 'jakeb');
    expect(getByTestId('display-name-field').props.value).toBe('Jake A');
  });

  it('SI3 — a taken handle shows "Taken" and disables Continue', async () => {
    mockedCheckUsername.mockResolvedValueOnce({ available: false, valid: true });
    const { getByTestId, getByText } = render(<UsernameScreen />);
    fireEvent.changeText(getByTestId('username-field'), 'jakey');
    await waitFor(() => expect(getByText('Taken')).toBeTruthy());
    expect(getByTestId('username-submit').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('SI3 — a free handle shows "Available"', async () => {
    mockedCheckUsername.mockResolvedValueOnce({ available: true, valid: true });
    const { getByTestId, getByText } = render(<UsernameScreen />);
    fireEvent.changeText(getByTestId('username-field'), 'jakey');
    await waitFor(() => expect(getByText('Available')).toBeTruthy());
  });

  it('SI5 — submitting sends the handle (display name defaults to it) and routes home', async () => {
    const { getByTestId } = render(<UsernameScreen />);
    fireEvent.changeText(getByTestId('username-field'), 'jakey');
    fireEvent.press(getByTestId('username-submit'));
    await waitFor(() =>
      expect(mockedUpdateProfile).toHaveBeenCalledWith('tok', {
        username: 'jakey',
        displayName: 'jakey',
      }),
    );
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });

  it('SI6 — a 409 from the server surfaces as "That username is taken."', async () => {
    mockedUpdateProfile.mockRejectedValueOnce(new Error('That username is taken.'));
    const { getByTestId, getByText } = render(<UsernameScreen />);
    fireEvent.changeText(getByTestId('username-field'), 'jakey');
    fireEvent.press(getByTestId('username-submit'));
    await waitFor(() => expect(getByText('That username is taken.')).toBeTruthy());
  });

  it('SI7 — prefills the display name from an Apple-carried name', () => {
    setPendingDisplayName('Jake Askin');
    const { getByTestId } = render(<UsernameScreen />);
    expect(getByTestId('display-name-field').props.value).toBe('Jake Askin');
  });
});
