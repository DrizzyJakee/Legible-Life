import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import NotificationsScreen from '../../app/notifications';
import { fetchNotifications, fetchUnreadCount, markNotificationRead } from '../api/notifications';
import { SessionContext } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';
import { Bell } from '../components/Bell';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), navigate: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/notifications', () => ({
  fetchNotifications: jest.fn(),
  fetchUnreadCount: jest.fn(),
  markNotificationRead: jest.fn(),
  markAllNotificationsRead: jest.fn(),
  fetchNotificationPreferences: jest.fn(),
  updateNotificationPreferences: jest.fn(),
  registerPushToken: jest.fn(),
}));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedList = fetchNotifications as jest.MockedFunction<typeof fetchNotifications>;
const mockedUnread = fetchUnreadCount as jest.MockedFunction<typeof fetchUnreadCount>;
const mockedMarkRead = markNotificationRead as jest.MockedFunction<typeof markNotificationRead>;

function wrap(ui: ReactNode): ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const SESSION = { access_token: 't' };

beforeEach(() => {
  jest.clearAllMocks();
  mockedUseSession.mockReturnValue({ session: SESSION } as unknown as ReturnType<
    typeof useSession
  >);
  mockedMarkRead.mockResolvedValue({ read: true });
});

const ROW = {
  id: 'n1',
  category: 'follows' as const,
  type: 'friend_request',
  actor: { id: 'a1', username: 'sam', displayName: 'Sam' },
  targetType: 'profile',
  targetId: 'a1',
  metadata: {},
  readAt: null,
  createdAt: '2026-05-30T00:00:00Z',
};

describe('Notifications inbox (project L1/L2)', () => {
  it('renders exactly the six locked tabs (P10g)', async () => {
    mockedList.mockResolvedValue({ items: [ROW], nextCursor: null, unreadCount: 1 });
    const { getByTestId } = wrap(<NotificationsScreen />);
    for (const t of ['all', 'likes', 'comments', 'follows', 'lists', 'accolades']) {
      expect(getByTestId(`notif-tab-${t}`)).toBeTruthy();
    }
    await waitFor(() => expect(mockedList).toHaveBeenCalled());
  });

  it('refetches with the selected tab when a tab is pressed (P10g)', async () => {
    mockedList.mockResolvedValue({ items: [ROW], nextCursor: null, unreadCount: 1 });
    const { getByTestId } = wrap(<NotificationsScreen />);
    await waitFor(() => expect(mockedList).toHaveBeenCalledWith('t', 'all'));
    fireEvent.press(getByTestId('notif-tab-follows'));
    await waitFor(() => expect(mockedList).toHaveBeenCalledWith('t', 'follows'));
  });

  it('marks the visible unread items read on open (P10c/L1)', async () => {
    mockedList.mockResolvedValue({ items: [ROW], nextCursor: null, unreadCount: 1 });
    wrap(<NotificationsScreen />);
    await waitFor(() => expect(mockedMarkRead).toHaveBeenCalledWith('t', 'n1'));
  });
});

describe('Bell unread badge (project L1)', () => {
  function renderBell(): ReturnType<typeof render> {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <SessionContext.Provider value={{ session: SESSION } as never}>
          <Bell />
        </SessionContext.Provider>
      </QueryClientProvider>,
    );
  }

  it('shows the unread count badge when there are unread items (P10c)', async () => {
    mockedUnread.mockResolvedValue({ unreadCount: 5 });
    const { findByTestId, findByText } = renderBell();
    expect(await findByTestId('bell-unread-badge')).toBeTruthy();
    expect(await findByText('5')).toBeTruthy();
  });

  it('hides the badge at zero unread (P10c)', async () => {
    mockedUnread.mockResolvedValue({ unreadCount: 0 });
    const { queryByTestId } = renderBell();
    await waitFor(() => expect(mockedUnread).toHaveBeenCalled());
    expect(queryByTestId('bell-unread-badge')).toBeNull();
  });
});
