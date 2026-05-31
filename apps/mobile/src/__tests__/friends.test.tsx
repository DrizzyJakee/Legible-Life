import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import FriendsScreen from '../../app/friends';
import { acceptFriend, fetchIncomingRequests, requestFriend } from '../api/social';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

// jest hoists these above the imports.
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/social', () => ({
  fetchIncomingRequests: jest.fn(() =>
    Promise.resolve([
      {
        friendshipId: 'fr1',
        requester: { id: 'b', username: 'bob', displayName: 'Bob', avatarUrl: null },
      },
    ]),
  ),
  fetchFriends: jest.fn(() => Promise.resolve([])),
  fetchFollowing: jest.fn(() => Promise.resolve([])),
  fetchSuggestions: jest.fn(() =>
    Promise.resolve([
      {
        id: 'c',
        username: 'cara',
        displayName: 'Cara',
        mutualCount: 2,
        reason: 'friends_of_friends',
      },
    ]),
  ),
  acceptFriend: jest.fn(() => Promise.resolve({})),
  deleteFriendship: jest.fn(() => Promise.resolve()),
  follow: jest.fn(() => Promise.resolve()),
  requestFriend: jest.fn(() => Promise.resolve({ created: true })),
}));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedAccept = acceptFriend as jest.MockedFunction<typeof acceptFriend>;
const mockedRequest = requestFriend as jest.MockedFunction<typeof requestFriend>;
const mockedFetchRequests = fetchIncomingRequests as jest.MockedFunction<
  typeof fetchIncomingRequests
>;

function withQuery(node: ReactNode): React.JSX.Element {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

beforeEach(() => {
  mockedUseSession.mockReturnValue({
    session: { access_token: 'tok' } as unknown as NonNullable<SessionState['session']>,
    profile: null,
    loading: false,
    refreshProfile: jest.fn(async () => {}),
  });
});

describe('Friends & Suggestions (P4q)', () => {
  it('lists a suggestion and sends a friend request on Add', async () => {
    const { getByTestId } = render(withQuery(<FriendsScreen />));
    await waitFor(() => expect(getByTestId('add-c')).toBeTruthy());
    fireEvent.press(getByTestId('add-c'));
    await waitFor(() => expect(mockedRequest).toHaveBeenCalledWith('tok', 'c'));
  });

  it('accepts an incoming friend request', async () => {
    const { getByTestId } = render(withQuery(<FriendsScreen />));
    await waitFor(() => expect(getByTestId('accept-fr1')).toBeTruthy());
    fireEvent.press(getByTestId('accept-fr1'));
    await waitFor(() => expect(mockedAccept).toHaveBeenCalledWith('tok', 'fr1'));
    expect(mockedFetchRequests).toHaveBeenCalled();
  });
});
