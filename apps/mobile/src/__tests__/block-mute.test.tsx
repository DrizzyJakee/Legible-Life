import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import BlockedScreen from '../../app/blocked';
import FriendsScreen from '../../app/friends';
import { blockUser, unblockUser, unmuteUser } from '../api/social';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

// jest hoists these above the imports.
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/social', () => ({
  fetchIncomingRequests: jest.fn(() => Promise.resolve([])),
  fetchFriends: jest.fn(() =>
    Promise.resolve([{ id: 'f1', username: 'fran', displayName: 'Fran', avatarUrl: null }]),
  ),
  fetchFollowing: jest.fn(() => Promise.resolve([])),
  fetchSuggestions: jest.fn(() => Promise.resolve([])),
  fetchBlocked: jest.fn(() =>
    Promise.resolve([{ id: 'b1', username: 'baz', displayName: 'Baz', avatarUrl: null }]),
  ),
  fetchMuted: jest.fn(() =>
    Promise.resolve([{ id: 'm1', username: 'moe', displayName: 'Moe', avatarUrl: null }]),
  ),
  acceptFriend: jest.fn(() => Promise.resolve({})),
  deleteFriendship: jest.fn(() => Promise.resolve()),
  follow: jest.fn(() => Promise.resolve()),
  requestFriend: jest.fn(() => Promise.resolve({ created: true })),
  blockUser: jest.fn(() => Promise.resolve()),
  muteUser: jest.fn(() => Promise.resolve()),
  unblockUser: jest.fn(() => Promise.resolve()),
  unmuteUser: jest.fn(() => Promise.resolve()),
}));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedBlock = blockUser as jest.MockedFunction<typeof blockUser>;
const mockedUnblock = unblockUser as jest.MockedFunction<typeof unblockUser>;
const mockedUnmute = unmuteUser as jest.MockedFunction<typeof unmuteUser>;

function withQuery(node: ReactNode): React.JSX.Element {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

beforeEach(() => {
  mockedBlock.mockClear();
  mockedUseSession.mockReturnValue({
    session: { access_token: 'tok' } as unknown as NonNullable<SessionState['session']>,
    profile: null,
    loading: false,
    refreshProfile: jest.fn(async () => {}),
  });
});

describe('Block confirmation (P4r)', () => {
  it('gates block behind a confirmation dialog', async () => {
    const { getByTestId, queryByTestId } = render(withQuery(<FriendsScreen />));
    await waitFor(() => expect(getByTestId('block-f1')).toBeTruthy());
    expect(queryByTestId('confirm-dialog')).toBeNull();

    fireEvent.press(getByTestId('block-f1'));
    expect(getByTestId('confirm-dialog')).toBeTruthy();
    expect(mockedBlock).not.toHaveBeenCalled();

    fireEvent.press(getByTestId('confirm-accept'));
    await waitFor(() => expect(mockedBlock).toHaveBeenCalledWith('tok', 'f1'));
  });

  it('does not block when the dialog is cancelled', async () => {
    const { getByTestId, queryByTestId } = render(withQuery(<FriendsScreen />));
    await waitFor(() => expect(getByTestId('block-f1')).toBeTruthy());
    fireEvent.press(getByTestId('block-f1'));
    fireEvent.press(getByTestId('confirm-cancel'));
    expect(queryByTestId('confirm-dialog')).toBeNull();
    expect(mockedBlock).not.toHaveBeenCalled();
  });
});

describe('Blocked/Muted management (P4r)', () => {
  it('unblocks and unmutes from the management list', async () => {
    const { getByTestId } = render(withQuery(<BlockedScreen />));
    await waitFor(() => expect(getByTestId('unblock-b1')).toBeTruthy());
    fireEvent.press(getByTestId('unblock-b1'));
    await waitFor(() => expect(mockedUnblock).toHaveBeenCalledWith('tok', 'b1'));
    fireEvent.press(getByTestId('unmute-m1'));
    await waitFor(() => expect(mockedUnmute).toHaveBeenCalledWith('tok', 'm1'));
  });
});
