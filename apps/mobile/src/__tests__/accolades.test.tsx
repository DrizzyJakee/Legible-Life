import type { ProfileAccolade } from '@legible/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import AccoladeDetailScreen from '../../app/accolades/[family]';
import AccoladesOverviewScreen from '../../app/accolades/index';
import { fetchAccoladeDetail, fetchAccoladeOverview } from '../api/accolades';
import { useSession } from '../auth/useSession';
import { AccoladesGrid } from '../components/AccoladesGrid';

// jest hoists these above the imports.
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), navigate: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/accolades', () => ({
  fetchAccoladeOverview: jest.fn(),
  fetchAccoladeDetail: jest.fn(),
  fetchAccoladesByUsername: jest.fn(),
}));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedOverview = fetchAccoladeOverview as jest.MockedFunction<typeof fetchAccoladeOverview>;
const mockedDetail = fetchAccoladeDetail as jest.MockedFunction<typeof fetchAccoladeDetail>;

function wrap(ui: ReactNode): ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockedUseSession.mockReturnValue({
    session: { access_token: 't' },
  } as unknown as ReturnType<typeof useSession>);
});

const OVERVIEW_ITEM = {
  family: 'movie_critic',
  name: 'Movie Critic',
  level: 2,
  maxLevel: 2,
  earned: true,
  progress: 760,
  threshold: 750,
};

describe('Accolades overview (project K5/K6)', () => {
  it('shows the total Earned counter and hides percentiles under the cohort floor (P9k/P9n)', async () => {
    mockedOverview.mockResolvedValue({
      items: [OVERVIEW_ITEM],
      totalEarned: 4,
      allPct: null,
      friendsPct: null,
    });
    const { findByText, queryByTestId } = wrap(<AccoladesOverviewScreen />);
    await findByText('4 Earned');
    expect(queryByTestId('accolades-pct-all')).toBeNull();
    expect(queryByTestId('accolades-pct-friends')).toBeNull();
  });

  it('shows both percentiles when the server returns numbers (P9k/K6)', async () => {
    mockedOverview.mockResolvedValue({
      items: [OVERVIEW_ITEM],
      totalEarned: 4,
      allPct: 7,
      friendsPct: 8,
    });
    const { findByText } = wrap(<AccoladesOverviewScreen />);
    expect(await findByText('Top 7% Among All Users')).toBeTruthy();
    expect(await findByText('Top 8% Among Friends')).toBeTruthy();
  });

  it('navigates to the detail when a badge is tapped (P9k)', async () => {
    mockedOverview.mockResolvedValue({
      items: [OVERVIEW_ITEM],
      totalEarned: 4,
      allPct: null,
      friendsPct: null,
    });
    const { findByTestId } = wrap(<AccoladesOverviewScreen />);
    fireEvent.press(await findByTestId('accolade-card-movie_critic'));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});

describe('Accolade detail (project K4)', () => {
  it('renders the XP bar, requirement checklist, milestones and reward (P9l)', async () => {
    mockParams = { family: 'movie_critic' };
    mockedDetail.mockResolvedValue({
      family: 'movie_critic',
      name: 'Movie Critic',
      level: 1,
      maxLevel: 2,
      progress: 260,
      threshold: 750,
      requirements: [
        { label: 'Rate movies', have: 26, need: 75 },
        { label: 'Write movie reviews', have: 4, need: 10 },
      ],
      recentMilestones: [{ level: 1, earnedAt: '2026-05-30T00:00:00Z' }],
      nextLevelReward: 'Movie Critic L2 badge',
    });
    const { findByText, getByText, getByTestId } = wrap(<AccoladeDetailScreen />);
    expect(await findByText('260 / 750 XP')).toBeTruthy();
    expect(getByText(/Rate movies: 26 \/ 75/)).toBeTruthy();
    expect(getByText(/Write movie reviews: 4 \/ 10/)).toBeTruthy();
    expect(getByTestId('accolade-milestone-0')).toBeTruthy();
    expect(getByText(/Movie Critic L2 badge/)).toBeTruthy();
    expect(getByTestId('accolade-xp-fill')).toBeTruthy();
  });
});

describe('AccoladesGrid badge navigation (P9m)', () => {
  it('fires onPressBadge with the tapped accolade', () => {
    const onPress = jest.fn();
    const accolades: ProfileAccolade[] = [
      { key: 'movie_critic_l2', name: 'Movie Critic', level: 2, earned: true },
    ];
    const { getByTestId } = render(<AccoladesGrid accolades={accolades} onPressBadge={onPress} />);
    fireEvent.press(getByTestId('accolade-movie_critic_l2'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPress.mock.calls[0][0].key).toBe('movie_critic_l2');
  });
});
