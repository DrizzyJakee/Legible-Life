import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import SettingsScreen from '../../app/settings';
import { fetchNotificationPreferences, updateNotificationPreferences } from '../api/notifications';
import { useSession } from '../auth/useSession';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/notifications', () => ({
  fetchNotificationPreferences: jest.fn(),
  updateNotificationPreferences: jest.fn(),
}));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedFetch = fetchNotificationPreferences as jest.MockedFunction<
  typeof fetchNotificationPreferences
>;
const mockedUpdate = updateNotificationPreferences as jest.MockedFunction<
  typeof updateNotificationPreferences
>;

function wrap(ui: ReactNode): ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedUseSession.mockReturnValue({
    session: { access_token: 't' },
  } as unknown as ReturnType<typeof useSession>);
});

describe('Settings push preferences (project L4)', () => {
  it('renders the three push toggles from the persisted state (P10m)', async () => {
    mockedFetch.mockResolvedValue({
      pushComments: true,
      pushFriendRequests: true,
      pushAccolades: false,
    });
    const { findByTestId } = wrap(<SettingsScreen />);
    expect(await findByTestId('pref-comments')).toBeTruthy();
    expect(await findByTestId('pref-friend-requests')).toBeTruthy();
    expect(await findByTestId('pref-accolades')).toBeTruthy();
  });

  it('persists a toggle change via PATCH (P10m/L4)', async () => {
    mockedFetch.mockResolvedValue({
      pushComments: true,
      pushFriendRequests: true,
      pushAccolades: true,
    });
    mockedUpdate.mockResolvedValue({
      pushComments: false,
      pushFriendRequests: true,
      pushAccolades: true,
    });
    const { findByTestId } = wrap(<SettingsScreen />);
    const toggle = await findByTestId('pref-comments');
    fireEvent(toggle, 'valueChange', false);
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalledWith('t', { pushComments: false }));
  });
});
