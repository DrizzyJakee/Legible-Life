import { render } from '@testing-library/react-native';

import TabsLayout from '../../app/(tabs)/_layout';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';
import { TABS } from '../tabs';

jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const fakeSession = { access_token: 'tok' } as unknown as NonNullable<SessionState['session']>;

beforeEach(() => {
  mockedUseSession.mockReturnValue({
    session: fakeSession,
    profile: null,
    loading: false,
    refreshProfile: jest.fn(async () => {}),
  });
});

describe('tab shell (P1f)', () => {
  it('exposes exactly five tabs in the locked order Home/Search/+/Lists/Profile', () => {
    expect(TABS.map((t) => t.label)).toEqual(['Home', 'Search', '+', 'Lists', 'Profile']);
    expect(TABS.map((t) => t.route)).toEqual(['home', 'search', 'plus', 'lists', 'profile']);
  });

  it('renders each tab screen with its locked label, in order', () => {
    const { getByTestId, getAllByTestId } = render(<TabsLayout />);
    // The expo-router mock (jest.setup.ts) renders one Text node per
    // Tabs.Screen with the tab's label, in declaration order. Reading them
    // in order verifies P1f's "exactly these labels, in this order".
    const labels: string[] = [];
    for (const tab of TABS) {
      const node = getByTestId(`mock-tab-screen-${tab.route}`);
      labels.push(node.props.children);
    }
    expect(labels).toEqual(['Home', 'Search', '+', 'Lists', 'Profile']);

    // And exactly five tab screens were declared.
    expect(getAllByTestId(/^mock-tab-screen-/)).toHaveLength(5);
  });

  it('renders the notification bell in the header region', () => {
    const { getByTestId } = render(<TabsLayout />);
    // The mock pulls headerRight() into the header View; the Bell renders
    // an inner Pressable with testID="header-bell".
    expect(getByTestId('mock-tabs-header')).toBeTruthy();
    expect(getByTestId('header-bell')).toBeTruthy();
  });

  it('redirects signed-out users out of the tab shell', () => {
    mockedUseSession.mockReturnValue({
      session: null,
      profile: null,
      loading: false,
      refreshProfile: jest.fn(async () => {}),
    });
    const { getByTestId, queryByTestId } = render(<TabsLayout />);
    expect(getByTestId('redirect').props.children).toBe('/(auth)/welcome');
    expect(queryByTestId('mock-tabs')).toBeNull();
  });
});
