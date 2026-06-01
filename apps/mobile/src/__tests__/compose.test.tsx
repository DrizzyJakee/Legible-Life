import type { ItemSearchResult } from '@legible/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import type { ReactNode } from 'react';

import PlusTab from '../../app/(tabs)/plus';
import CreatePickerScreen from '../../app/create-picker';
import RateScreen from '../../app/rate';
import { searchItems } from '../api/items';
import { uploadImageAsset } from '../api/media';
import { createRating } from '../api/ratings';
import type { SessionState } from '../auth/SessionProvider';
import { useSession } from '../auth/useSession';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockParams = jest.fn<Record<string, string>, []>(() => ({}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams(),
}));
jest.mock('../auth/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../api/items', () => ({ searchItems: jest.fn(), createCustomItem: jest.fn() }));
jest.mock('../api/ratings', () => ({ createRating: jest.fn(() => Promise.resolve({ id: 'r1' })) }));
jest.mock('../api/media', () => ({ uploadImageAsset: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

const mockedUseSession = useSession as jest.MockedFunction<typeof useSession>;
const mockedSearch = searchItems as jest.MockedFunction<typeof searchItems>;
const mockedCreateRating = createRating as jest.MockedFunction<typeof createRating>;
const mockedUploadImageAsset = uploadImageAsset as jest.MockedFunction<typeof uploadImageAsset>;
const mockedLaunchImageLibrary = ImagePicker.launchImageLibraryAsync as jest.MockedFunction<
  typeof ImagePicker.launchImageLibraryAsync
>;

const dune: ItemSearchResult = {
  id: 'i1',
  category: 'movie',
  title: 'Dune: Part Two',
  subtitle: '2024 · Sci-Fi',
};

function withQuery(node: ReactNode): React.JSX.Element {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams.mockReturnValue({});
  mockedUseSession.mockReturnValue({
    session: { access_token: 'tok' } as unknown as NonNullable<SessionState['session']>,
    profile: null,
    loading: false,
    refreshProfile: jest.fn(async () => {}),
  });
  mockedSearch.mockResolvedValue([dune]);
  mockedUploadImageAsset.mockResolvedValue({ id: 'photo-1' } as Awaited<
    ReturnType<typeof uploadImageAsset>
  >);
  mockedLaunchImageLibrary.mockResolvedValue({ canceled: true, assets: null });
});

describe('rate-compose entry from + (P5p)', () => {
  it('renders the Create landing page with the two visible actions', () => {
    const { getByText, queryByTestId } = render(withQuery(<PlusTab />));
    expect(getByText('What would you like to do?')).toBeTruthy();
    expect(getByText('Rate')).toBeTruthy();
    expect(getByText('List')).toBeTruthy();
    expect(queryByTestId('create-hero-still-life')).toBeNull();
    expect(queryByTestId('create-photo-option')).toBeNull();
    expect(queryByTestId('item-search-input')).toBeNull();
  });

  it('opens the rate picker from the Rate Something option', () => {
    const { getByTestId } = render(withQuery(<PlusTab />));
    fireEvent.press(getByTestId('create-rate-option'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/create-picker',
      params: { mode: 'rate' },
    });
  });

  it('opens the list composer from the create list option', () => {
    const { getByTestId } = render(withQuery(<PlusTab />));
    fireEvent.press(getByTestId('create-list-option'));
    expect(mockPush).toHaveBeenCalledWith('/lists/new');
  });
});

describe('create picker', () => {
  it('selects an item for a normal rating', async () => {
    mockParams.mockReturnValue({ mode: 'rate' });
    const { getByTestId } = render(withQuery(<CreatePickerScreen />));
    fireEvent.changeText(getByTestId('create-picker-search'), 'dune');
    await waitFor(() => expect(getByTestId('create-picker-item-i1')).toBeTruthy());
    fireEvent.press(getByTestId('create-picker-item-i1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/rate',
      params: {
        itemId: 'i1',
        itemTitle: 'Dune: Part Two',
        itemCategory: 'movie',
        itemSubtitle: '2024 · Sci-Fi',
      },
    });
  });

  it('selects an item for a photo memory and starts the photo flow', async () => {
    mockParams.mockReturnValue({ mode: 'photo' });
    const { getByTestId } = render(withQuery(<CreatePickerScreen />));
    fireEvent.changeText(getByTestId('create-picker-search'), 'dune');
    await waitFor(() => expect(getByTestId('create-picker-item-i1')).toBeTruthy());
    fireEvent.press(getByTestId('create-picker-item-i1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/rate',
      params: {
        itemId: 'i1',
        itemTitle: 'Dune: Part Two',
        itemCategory: 'movie',
        itemSubtitle: '2024 · Sci-Fi',
        startPhoto: '1',
      },
    });
  });
});

describe('rate screen (P5p / P5q + continuous-rating-scale + rating-precise-entry)', () => {
  it('pre-fills the item title and publishes a dragged 0.1 value', async () => {
    mockParams.mockReturnValue({
      itemId: 'i1',
      itemTitle: 'Dune: Part Two',
      itemCategory: 'movie',
      itemSubtitle: '2024 · Sci-Fi',
    });
    const { getByTestId, getByText, queryByText } = render(withQuery(<RateScreen />));
    // P5q — the item passed via "rate it too" / search is pre-filled.
    expect(getByText('Dune: Part Two')).toBeTruthy();
    expect(getByTestId('rate-experience-kind').props.children).toBe('2024 • Film • Sci-Fi');
    expect(queryByText('Show')).toBeNull();

    // Opens with no rating set (empty field) and Publish disabled (a press is a no-op).
    expect(getByTestId('rate-readout').props.children).toBe('/ 5.00');
    expect(getByTestId('rate-rating-input').props.value).toBe('');
    fireEvent.press(getByTestId('rate-publish'));
    expect(mockedCreateRating).not.toHaveBeenCalled();

    // RP1/RP4 — dragging maps ABSOLUTE pageX → nearest 0.1 and mirrors into the field.
    const stars = getByTestId('rate-stars-stars');
    fireEvent(stars, 'layout', { nativeEvent: { layout: { width: 250 } } });
    fireEvent(stars, 'responderGrant', { nativeEvent: { pageX: 235 } }); // 235/250*5 = 4.7
    expect(getByTestId('rate-rating-input').props.value).toBe('4.70');
    expect(getByTestId('rate-readout').props.children).toBe('/ 5.00');

    fireEvent.changeText(getByTestId('review-input'), 'Loved it');
    fireEvent.press(getByTestId('rate-publish'));
    // Publish sends the exact dragged value.
    await waitFor(() =>
      expect(mockedCreateRating).toHaveBeenCalledWith('tok', {
        itemId: 'i1',
        ratingValue: 4.7,
        visibility: 'friends',
        reviewText: 'Loved it',
      }),
    );
  });

  it('RP2/RP3/RP5 — typing a 2-decimal value sets, enables, and publishes that value', async () => {
    mockParams.mockReturnValue({
      itemId: 'i1',
      itemTitle: 'Dune: Part Two',
      itemCategory: 'movie',
      itemSubtitle: '2024 · Sci-Fi',
    });
    const { getByTestId } = render(withQuery(<RateScreen />));

    fireEvent.changeText(getByTestId('rate-rating-input'), '4.82');
    expect(getByTestId('rate-readout').props.children).toBe('/ 5.00');
    fireEvent.press(getByTestId('rate-publish'));
    await waitFor(() =>
      expect(mockedCreateRating).toHaveBeenCalledWith('tok', {
        itemId: 'i1',
        ratingValue: 4.82,
        visibility: 'friends',
      }),
    );
  });

  it('RSP1/RSP4/RSP5 — slider drag is precise and the audience selector uses private copy', async () => {
    mockParams.mockReturnValue({
      itemId: 'i1',
      itemTitle: 'Dune: Part Two',
      itemCategory: 'movie',
      itemSubtitle: '2024 · Sci-Fi',
    });
    const { getByTestId, getByText } = render(withQuery(<RateScreen />));

    expect(getByText('Only me')).toBeTruthy();

    const slider = getByTestId('rate-slider-track');
    fireEvent(slider, 'layout', { nativeEvent: { layout: { width: 250 } } });
    fireEvent(slider, 'responderGrant', { nativeEvent: { pageX: 142.5 } });
    expect(getByTestId('rate-rating-input').props.value).toBe('2.85');

    fireEvent.press(getByTestId('visibility-private'));
    fireEvent.press(getByTestId('rate-publish'));
    await waitFor(() =>
      expect(mockedCreateRating).toHaveBeenCalledWith('tok', {
        itemId: 'i1',
        ratingValue: 2.85,
        visibility: 'private',
      }),
    );
  });

  it('RP3 — typed input clamps to 5; clearing the field disables Publish', async () => {
    mockParams.mockReturnValue({
      itemId: 'i1',
      itemTitle: 'Dune: Part Two',
      itemCategory: 'movie',
    });
    const { getByTestId } = render(withQuery(<RateScreen />));
    const input = getByTestId('rate-rating-input');

    fireEvent.changeText(input, '7'); // > 5 → clamps to 5
    fireEvent.press(getByTestId('rate-publish'));
    await waitFor(() =>
      expect(mockedCreateRating).toHaveBeenCalledWith('tok', {
        itemId: 'i1',
        ratingValue: 5,
        visibility: 'friends',
      }),
    );

    mockedCreateRating.mockClear();
    fireEvent.changeText(input, ''); // cleared → unset → disabled
    expect(getByTestId('rate-readout').props.children).toBe('/ 5.00');
    fireEvent.press(getByTestId('rate-publish'));
    expect(mockedCreateRating).not.toHaveBeenCalled();
  });

  it('U24 — Edit on the selected-item card routes back to the item picker', () => {
    mockParams.mockReturnValue({
      itemId: 'i1',
      itemTitle: 'Dune: Part Two',
      itemCategory: 'movie',
      itemSubtitle: '2024 · Sci-Fi',
    });
    const { getByTestId } = render(withQuery(<RateScreen />));
    fireEvent.press(getByTestId('rate-edit-item'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create-picker', params: { mode: 'rate' } });
  });

  it('opens the photo picker when launched from Add a Photo Memory', async () => {
    mockParams.mockReturnValue({
      itemId: 'i1',
      itemTitle: 'Dune: Part Two',
      itemCategory: 'movie',
      startPhoto: '1',
    });
    mockedLaunchImageLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file://photo.jpg',
          mimeType: 'image/jpeg',
          fileSize: 1234,
          width: 400,
          height: 300,
          fileName: 'photo.jpg',
        },
      ],
    });
    const { getByTestId } = render(withQuery(<RateScreen />));
    await waitFor(() => expect(mockedLaunchImageLibrary).toHaveBeenCalled());
    await waitFor(() =>
      expect(mockedUploadImageAsset).toHaveBeenCalledWith('tok', {
        uri: 'file://photo.jpg',
        mimeType: 'image/jpeg',
        byteSize: 1234,
        width: 400,
        height: 300,
        fileName: 'photo.jpg',
      }),
    );
    await waitFor(() => expect(getByTestId('rate-photo-photo-1')).toBeTruthy());
  });
});
