// Phase 7 mobile RNTL coverage (P7o–v). Hub tabs + editorial rail (P7p), collage
// fallback (P7o), create + up/down reorder (P7q), List Detail header/items + Make
// My Version + save-each (P7r), List·Map enable/disable gating + pin tap (P7s/t),
// feed list-card "View list" routing (P7u). react-native-maps is mocked in
// jest.setup; the API modules are mocked here.

import type {
  FeedItem,
  ItemSearchResult,
  ListsHubResponse,
  MakeMyVersionResponse,
  PostDetail,
  PublicProfile,
  RankingDetail,
  RankingSummary,
} from '@legible/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import ListsTab from '../../app/(tabs)/lists';
import ListDetailScreen from '../../app/lists/[id]/index';
import NewRankingScreen from '../../app/lists/new';
import { savePost } from '../api/engagement';
import { fetchPost } from '../api/feed';
import { searchItems } from '../api/items';
import { createRanking, getListsHub, getRanking, makeMyVersion } from '../api/rankings';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';
import { CollageCover } from '../components/CollageCover';
import { FeedCard } from '../components/FeedCard';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'rk1' }),
}));
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/rankings', () => ({
  getListsHub: jest.fn(),
  getRanking: jest.fn(),
  createRanking: jest.fn(),
  makeMyVersion: jest.fn(),
  reorderRanking: jest.fn(),
  updateRanking: jest.fn(),
  addRankingItems: jest.fn(),
}));
jest.mock('../api/feed', () => ({ fetchPost: jest.fn() }));
jest.mock('../api/items', () => ({ searchItems: jest.fn(), createCustomItem: jest.fn() }));
jest.mock('../api/engagement', () => ({
  savePost: jest.fn(),
  unsave: jest.fn(),
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  createComment: jest.fn(),
  reactToComment: jest.fn(),
  unreactToComment: jest.fn(),
}));
jest.mock('../api/media', () => ({ uploadImageAsset: jest.fn() }));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedGetHub = getListsHub as jest.MockedFunction<typeof getListsHub>;
const mockedGetRanking = getRanking as jest.MockedFunction<typeof getRanking>;
const mockedCreate = createRanking as jest.MockedFunction<typeof createRanking>;
const mockedMakeMyVersion = makeMyVersion as jest.MockedFunction<typeof makeMyVersion>;
const mockedFetchPost = fetchPost as jest.MockedFunction<typeof fetchPost>;
const mockedSearchItems = searchItems as jest.MockedFunction<typeof searchItems>;
const mockedSavePost = savePost as jest.MockedFunction<typeof savePost>;

const creator: PublicProfile = {
  id: 'u1',
  username: 'jake',
  displayName: 'Jake',
  isCreator: true,
  counts: { friends: 1, following: 2, ratings: 3, lists: 4 },
};

const summary: RankingSummary = {
  id: 'rk1',
  title: 'Top NYC Date Spots',
  creator,
  previewItems: [{ id: 'i1', title: 'Lucali' }],
  visibility: 'public',
  counts: { saves: 5, comments: 2, shares: 0 },
};

const hubResponse: ListsHubResponse = {
  tab: 'featured',
  lists: [summary],
  featuredByLegible: [summary],
};

function detailWithGeo(geoCount: number): RankingDetail {
  const items = [
    {
      itemId: 'i1',
      position: 1,
      note: 'Iconic.',
      title: 'Lucali',
      category: 'restaurant' as const,
      ...(geoCount >= 1 ? { locationLat: 40.68, locationLng: -73.99 } : {}),
    },
    {
      itemId: 'i2',
      position: 2,
      title: 'Velvet Cellar',
      category: 'bar' as const,
      ...(geoCount >= 2 ? { locationLat: 40.71, locationLng: -73.98 } : {}),
    },
  ];
  return {
    id: 'rk1',
    title: 'Top NYC Date Spots',
    creator,
    visibility: 'public',
    activityEventId: 'ae1',
    counts: { saves: 5, comments: 2, shares: 0 },
    items,
    viewerState: { isOwner: false, liked: false, saved: false },
    sourceDeleted: false,
  };
}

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
  mockedGetHub.mockResolvedValue(hubResponse);
  mockedGetRanking.mockResolvedValue(detailWithGeo(2));
  mockedFetchPost.mockResolvedValue({ comments: [] } as unknown as PostDetail);
  mockedMakeMyVersion.mockResolvedValue({ rankingId: 'clone1' } as MakeMyVersionResponse);
  mockedCreate.mockResolvedValue({ rankingId: 'new1' });
  mockedSavePost.mockResolvedValue({ created: true });
});

describe('Lists Hub (P7p / H5+H7)', () => {
  it('renders exactly the four tabs + the editorial Featured-by-Legible rail', async () => {
    const { getByTestId } = render(withQuery(<ListsTab />));
    for (const key of ['featured', 'following', 'trending', 'friends']) {
      expect(getByTestId(`hub-tab-${key}`)).toBeTruthy();
    }
    expect(mockedGetHub).toHaveBeenCalledWith('tok', 'featured');
    // the editorial rail renders once the hub query resolves
    await waitFor(() => expect(getByTestId('hub-featured-rail')).toBeTruthy());
  });
});

describe('CollageCover fallback (P7o / H6)', () => {
  it('renders the cover image when present, else a collage grid', () => {
    const withCover = render(<CollageCover coverImageUrl="https://x/c.jpg" previewItems={[]} />);
    expect(withCover.getByTestId('list-cover')).toBeTruthy();

    const noCover = render(
      <CollageCover previewItems={[{ id: 'i1', title: 'Lucali', imageUrl: 'https://x/p.jpg' }]} />,
    );
    expect(noCover.getByTestId('list-collage')).toBeTruthy();
  });
});

describe('Create + up/down reorder (P7q / H1+H2)', () => {
  it('adds items via search, reorders, and publishes the new order', async () => {
    const items: ItemSearchResult[] = [
      { id: 'i1', category: 'movie', title: 'Item One' },
      { id: 'i2', category: 'movie', title: 'Item Two' },
    ];
    mockedSearchItems.mockResolvedValue(items);

    const { getByTestId } = render(withQuery(<NewRankingScreen />));
    fireEvent.changeText(getByTestId('ranking-title'), 'My List');

    fireEvent.changeText(getByTestId('ranking-item-search'), 'item');
    await waitFor(() => expect(getByTestId('add-item-i1')).toBeTruthy());
    fireEvent.press(getByTestId('add-item-i1'));

    fireEvent.changeText(getByTestId('ranking-item-search'), 'item');
    await waitFor(() => expect(getByTestId('add-item-i2')).toBeTruthy());
    fireEvent.press(getByTestId('add-item-i2'));

    // order is [i1, i2]; move i2 up -> [i2, i1]
    fireEvent.press(getByTestId('editor-up-i2'));
    fireEvent.press(getByTestId('ranking-publish'));

    await waitFor(() => expect(mockedCreate).toHaveBeenCalled());
    expect(mockedCreate).toHaveBeenCalledWith('tok', {
      title: 'My List',
      visibility: 'public',
      items: [{ itemId: 'i2' }, { itemId: 'i1' }],
    });
  });
});

describe('List Detail (P7r / H3+H4)', () => {
  it('shows the header + items, saves an item with server-derived attribution', async () => {
    const { getByTestId } = render(withQuery(<ListDetailScreen />));
    await waitFor(() => expect(getByTestId('list-detail')).toBeTruthy());
    expect(getByTestId('detail-item-i1')).toBeTruthy();

    fireEvent.press(getByTestId('save-item-i1'));
    await waitFor(() =>
      expect(mockedSavePost).toHaveBeenCalledWith('tok', {
        targetType: 'item',
        targetId: 'i1',
        sourceRankingId: 'rk1',
      }),
    );
  });

  it('Make My Version clones and navigates to the new list', async () => {
    const { getByTestId } = render(withQuery(<ListDetailScreen />));
    await waitFor(() => expect(getByTestId('make-my-version')).toBeTruthy());
    fireEvent.press(getByTestId('make-my-version'));
    await waitFor(() => expect(mockedMakeMyVersion).toHaveBeenCalledWith('tok', 'rk1'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/lists/[id]', params: { id: 'clone1' } });
  });
});

describe('List·Map gating (P7s/P7t / H8+H9)', () => {
  it('hides the Map toggle when fewer than 2 items have lat/lng', async () => {
    mockedGetRanking.mockResolvedValue(detailWithGeo(1));
    const { getByTestId, queryByTestId } = render(withQuery(<ListDetailScreen />));
    await waitFor(() => expect(getByTestId('list-detail')).toBeTruthy());
    expect(queryByTestId('list-view-toggle')).toBeNull();
  });

  it('shows Map at ≥2 geo items; switching renders pins that open item detail', async () => {
    const { getByTestId } = render(withQuery(<ListDetailScreen />));
    await waitFor(() => expect(getByTestId('list-view-toggle')).toBeTruthy());
    fireEvent.press(getByTestId('view-map'));
    expect(getByTestId('map-view')).toBeTruthy();
    expect(getByTestId('map-pin-i1')).toBeTruthy();
    fireEvent.press(getByTestId('map-callout-i1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/rate',
      params: { itemId: 'i1', itemTitle: 'Lucali', itemCategory: 'restaurant' },
    });
  });
});

describe('Feed list-card → List Detail (P7u)', () => {
  it('routes the "View list" action to the real list detail', () => {
    const feedItem = {
      id: 'ae9',
      type: 'ranking',
      actor: { id: 'u1', username: 'jake', displayName: 'Jake', isCreator: false },
      createdAt: '2026-05-30T00:00:00.000Z',
      visibility: 'public',
      payload: { rankingId: 'rk9', title: 'A List', previewItemTitles: [], itemCount: 3 },
      counts: { likes: 0, comments: 0, saves: 0 },
      viewerState: { liked: false, saved: false, commented: false },
    } as unknown as FeedItem;

    const { getByTestId } = render(
      <FeedCard
        item={feedItem}
        onOpen={jest.fn()}
        onToggleLike={jest.fn()}
        onToggleSave={jest.fn()}
        onRateItToo={jest.fn()}
        showFypScore={false}
      />,
    );
    fireEvent.press(getByTestId('view-list-ae9'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/lists/[id]', params: { id: 'rk9' } });
  });
});
