import type {
  ExternalItemResult,
  Item,
  PersonResult,
  PublicProfile,
  RankingResult,
  SearchItemResult,
  SearchListResponse,
  SearchTopResponse,
} from '@legible/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import SearchTabScreen from '../../app/(tabs)/search';
import { importExternalItem, searchExternal, searchTab, searchTop } from '../api/search';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/search', () => ({
  searchTop: jest.fn(),
  searchTab: jest.fn(),
  searchExternal: jest.fn(),
  importExternalItem: jest.fn(),
}));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedSearchTop = searchTop as jest.MockedFunction<typeof searchTop>;
const mockedSearchTab = searchTab as jest.MockedFunction<typeof searchTab>;
const mockedSearchExternal = searchExternal as jest.MockedFunction<typeof searchExternal>;
const mockedImport = importExternalItem as jest.MockedFunction<typeof importExternalItem>;

const creator: PublicProfile = {
  id: 'p-quill',
  username: 'quill',
  displayName: 'Quill Marlowe',
  isCreator: true,
  counts: { friends: 1, following: 2, ratings: 3, lists: 4 },
};
const person: PersonResult = {
  type: 'person',
  id: 'p-quill',
  username: 'quill',
  displayName: 'Quill Marlowe',
};
const ranking: RankingResult = {
  type: 'ranking',
  id: 'rk1',
  title: 'Best Pizza in Brooklyn',
  creator,
  previewItems: [],
};
const item: SearchItemResult = {
  type: 'item',
  id: 'it1',
  category: 'movie',
  title: 'Dune: Part Two',
  subtitle: '2024',
};
const external: ExternalItemResult = {
  type: 'external_item',
  provider: 'tmdb',
  externalId: '693134',
  category: 'movie',
  title: 'Dune Web Result',
};

const topResponse: SearchTopResponse = {
  sections: { people: [person], lists: [ranking], titles: [item] },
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
  mockedSearchTop.mockResolvedValue(topResponse);
  mockedSearchTab.mockImplementation((_t, tab) => {
    const sparse = tab === 'titles' || tab === 'places';
    const results = tab === 'people' ? [person] : tab === 'lists' ? [ranking] : [item];
    return Promise.resolve({ results, sparse } as SearchListResponse);
  });
  mockedSearchExternal.mockResolvedValue({ results: [external], sparse: false });
  mockedImport.mockResolvedValue({
    id: 'imported-id',
    title: 'Imported Title',
    category: 'movie',
    subtitle: '2024',
  } as unknown as Item);
});

describe('Search discovery tabs', () => {
  it('renders the mockup category strip without a Watches tab', () => {
    const { getByTestId, queryByTestId } = render(withQuery(<SearchTabScreen />));
    for (const key of ['for-you', 'people', 'titles', 'lists', 'places']) {
      expect(getByTestId(`search-tab-${key}`)).toBeTruthy();
    }
    expect(queryByTestId('search-tab-watches')).toBeNull();
    expect(queryByTestId('search-tab-top')).toBeNull();
    expect(queryByTestId('search-tab-movie')).toBeNull();
    expect(queryByTestId('search-tab-categories')).toBeNull();
  });

  it('changes the below-minimum discovery body when category tabs are pressed', () => {
    const { getByTestId, getByText } = render(withQuery(<SearchTabScreen />));

    fireEvent.press(getByTestId('search-tab-people'));
    expect(getByTestId('search-discovery-people')).toBeTruthy();
    expect(getByText('People to follow')).toBeTruthy();

    fireEvent.press(getByTestId('search-tab-titles'));
    expect(getByTestId('search-discovery-titles')).toBeTruthy();
    expect(getByText('Titles for you')).toBeTruthy();

    fireEvent.press(getByTestId('search-tab-lists'));
    expect(getByTestId('search-discovery-lists')).toBeTruthy();
    expect(getByText('Lists to save')).toBeTruthy();

    fireEvent.press(getByTestId('search-tab-places'));
    expect(getByTestId('search-discovery-places')).toBeTruthy();
    expect(getByText('Places for you')).toBeTruthy();
  });

  it('expands For You discovery sections from the See all controls', () => {
    const { getByTestId, queryByTestId } = render(withQuery(<SearchTabScreen />));

    expect(queryByTestId('suggested-card-osteria')).toBeNull();
    fireEvent.press(getByTestId('discovery-action-suggested-for-you'));
    expect(getByTestId('suggested-card-osteria')).toBeTruthy();

    expect(queryByTestId('fyp-pick-dolomites')).toBeNull();
    fireEvent.press(getByTestId('discovery-action-fyp-picks'));
    expect(getByTestId('fyp-pick-dolomites')).toBeTruthy();
  });
});

describe('below-min query (P6v)', () => {
  it('shows the discovery landing and does not fetch before the minimum length', () => {
    const { getByTestId, getByText } = render(withQuery(<SearchTabScreen />));
    expect(getByTestId('search-discovery')).toBeTruthy();
    expect(getByText('Suggested for you')).toBeTruthy();
    expect(getByText('FYP picks')).toBeTruthy();
    expect(getByTestId('fyp-pick-atomic-habits')).toBeTruthy();
    expect(getByTestId('recent-search-Osteria Francescana')).toBeTruthy();
    expect(mockedSearchTop).not.toHaveBeenCalled();
    expect(mockedSearchTab).not.toHaveBeenCalled();
  });

  it('runs a recent search chip when tapped', async () => {
    const { getByTestId } = render(withQuery(<SearchTabScreen />));
    fireEvent.press(getByTestId('recent-search-Osteria Francescana'));
    await waitFor(() => expect(mockedSearchTop).toHaveBeenCalledWith('tok', 'Osteria Francescana'));
  });
});

describe('Top is sectioned People-first (I2 / P6b)', () => {
  it('renders a People section first, then Lists and Titles', async () => {
    const { getByTestId } = render(withQuery(<SearchTabScreen />));
    fireEvent.changeText(getByTestId('search-input'), 'dune');
    await waitFor(() => expect(mockedSearchTop).toHaveBeenCalledWith('tok', 'dune'));
    await waitFor(() => expect(getByTestId('search-section-people')).toBeTruthy());
    expect(getByTestId('search-person-p-quill')).toBeTruthy();
    expect(getByTestId('search-section-lists')).toBeTruthy();
    expect(getByTestId('search-section-titles')).toBeTruthy();
  });
});

describe('non-blocking external fallback (I4 / P6i)', () => {
  it('renders local Titles results, then fires the external pass and appends web results', async () => {
    const { getByTestId } = render(withQuery(<SearchTabScreen />));
    fireEvent.press(getByTestId('search-tab-titles'));
    fireEvent.changeText(getByTestId('search-input'), 'zbloop');
    // local results render first...
    await waitFor(() => expect(getByTestId('search-item-it1')).toBeTruthy());
    // ...then the sparse signal fires the external second pass, appended after.
    await waitFor(() =>
      expect(mockedSearchExternal).toHaveBeenCalledWith('tok', 'titles', 'zbloop'),
    );
    await waitFor(() => expect(getByTestId('search-external-tmdb-693134')).toBeTruthy());
  });
});

describe('tap routing (scope decision 2 / P6l, P6p)', () => {
  it('routes person to profile, list to list detail, title to rate', async () => {
    const { getByTestId } = render(withQuery(<SearchTabScreen />));
    fireEvent.changeText(getByTestId('search-input'), 'dune');
    await waitFor(() => expect(getByTestId('search-person-p-quill')).toBeTruthy());

    fireEvent.press(getByTestId('search-person-p-quill'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/profiles/[username]',
      params: { username: 'quill' },
    });

    fireEvent.press(getByTestId('search-list-rk1'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/lists/[id]', params: { id: 'rk1' } });

    fireEvent.press(getByTestId('search-item-it1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/rate',
      params: {
        itemId: 'it1',
        itemTitle: 'Dune: Part Two',
        itemCategory: 'movie',
        itemSubtitle: '2024',
      },
    });
  });

  it('imports a tapped external_item then routes into rate pre-filled (P6l)', async () => {
    const { getByTestId } = render(withQuery(<SearchTabScreen />));
    fireEvent.press(getByTestId('search-tab-titles'));
    fireEvent.changeText(getByTestId('search-input'), 'zbloop');
    await waitFor(() => expect(getByTestId('search-external-tmdb-693134')).toBeTruthy());

    fireEvent.press(getByTestId('search-external-tmdb-693134'));
    await waitFor(() =>
      expect(mockedImport).toHaveBeenCalledWith('tok', {
        provider: 'tmdb',
        externalId: '693134',
        category: 'movie',
      }),
    );
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/rate',
        params: {
          itemId: 'imported-id',
          itemTitle: 'Imported Title',
          itemCategory: 'movie',
          itemSubtitle: '2024',
        },
      }),
    );
  });
});
