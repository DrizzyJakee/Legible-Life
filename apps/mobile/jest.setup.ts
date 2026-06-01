/**
 * Jest setup. Mocks the parts of expo-router that try to mount real router
 * containers — we want simple Views for the tab-shell smoke render.
 *
 * jest.mock factory functions cannot reference out-of-scope variables, so
 * imports live INSIDE each factory.
 */

// The Supabase client (src/lib/supabase.ts) builds a real client at module load
// (which needs a valid URL + a WebSocket transport Node 20 lacks). Bell now
// imports SessionContext, pulling supabase into the tab-shell / notifications
// renders, so stub the module — tests drive auth via mocked hooks, never the
// live client.
jest.mock('./src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: jest
        .fn()
        .mockReturnValue({ data: { subscription: { unsubscribe: jest.fn() } } }),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      signInWithIdToken: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));

jest.mock('expo-router', () => {
  const ReactInner = require('react');
  const { View, Text } = require('react-native');

  const TabsBase = ({ children, screenOptions }: any) => {
    const headerRight = screenOptions?.headerRight?.();
    return ReactInner.createElement(
      View,
      { testID: 'mock-tabs' },
      ReactInner.createElement(View, { testID: 'mock-tabs-header' }, headerRight),
      ReactInner.createElement(View, { testID: 'mock-tabs-screens' }, children),
    );
  };
  const Screen = ({ name, options }: any) => {
    if (options?.href === null) return null;
    return ReactInner.createElement(
      Text,
      { testID: `mock-tab-screen-${name}` },
      options?.tabBarLabel ?? options?.title ?? name,
    );
  };
  const Tabs = Object.assign(TabsBase, { Screen });
  const Stack = ({ children }: any) =>
    ReactInner.createElement(View, { testID: 'mock-stack' }, children);
  (Stack as any).Screen = () => null;

  // Redirect renders its href as text so routing tests can read the target.
  const Redirect = ({ href }: any) =>
    ReactInner.createElement(
      Text,
      { testID: 'redirect' },
      typeof href === 'string' ? href : JSON.stringify(href),
    );
  const Link = ({ children }: any) => ReactInner.createElement(Text, null, children);
  const router = {
    replace: jest.fn(),
    push: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
  };
  const useRouter = () => router;
  const useLocalSearchParams = () => ({});

  return { Tabs, Stack, Redirect, Link, useRouter, useLocalSearchParams };
});

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

// react-native-safe-area-context v5's `useSafeAreaInsets` throws
// ("No safe area value available") when no provider is mounted. Register the
// library's own jest mock so `ScreenContainer` (src/components/forms.tsx) and
// every screen that uses it render with default insets in RNTL tests.
jest.mock('react-native-safe-area-context', () => {
  return require('react-native-safe-area-context/jest/mock').default;
});

// @react-native-async-storage/async-storage is a native module (used by the
// Supabase client in src/lib/supabase.ts). Bell now imports SessionContext, so
// any screen that renders Bell pulls this in — register the library's jest mock.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// expo-notifications / expo-device are native modules with no RNTL impl. Mock a
// granted-permission happy path; individual tests override per case (e.g. denial).
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: 'ExponentPushToken[test]' }),
}));
jest.mock('expo-device', () => ({ isDevice: true }));

// react-native-maps is a native module (no JS impl in the RNTL/jsdom env). Mock
// MapView/Marker/Callout as Views that keep their testIDs + onPress so the
// List·Map gating + pin-tap routing are testable without a dev build.
jest.mock('react-native-maps', () => {
  const ReactInner = require('react');
  const { View } = require('react-native');
  const MockMapView = ({ children, testID }: any) =>
    ReactInner.createElement(View, { testID: testID ?? 'map-view' }, children);
  const MockMarker = ({ children, testID }: any) =>
    ReactInner.createElement(View, { testID }, children);
  const MockCallout = ({ children, testID, onPress }: any) =>
    ReactInner.createElement(View, { testID, onPress }, children);
  return { __esModule: true, default: MockMapView, Marker: MockMarker, Callout: MockCallout };
});

// @expo-google-fonts/inter's entry require()s .ttf assets the jsdom env can't
// load. Mock useFonts as already-loaded + the faces as stable strings so the
// design-system fontFamily tokens resolve in RNTL (design-refresh Step 2).
jest.mock('@expo-google-fonts/inter', () => ({
  useFonts: () => [true, null],
  Inter_400Regular: 'Inter_400Regular',
  Inter_500Medium: 'Inter_500Medium',
  Inter_600SemiBold: 'Inter_600SemiBold',
  Inter_700Bold: 'Inter_700Bold',
}));

// expo-splash-screen — native module; no-op the async prevent/hide calls.
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(undefined),
  hideAsync: jest.fn().mockResolvedValue(undefined),
}));

// react-native-svg — render its primitives as plain Views so the design-system
// Logo/Icon/StarRating/hex-badge SVGs mount in RNTL without the native canvas.
// Preserve testID/children/onPress so component queries still work.
jest.mock('react-native-svg', () => {
  const ReactInner = require('react');
  const { View } = require('react-native');
  const make =
    (name: string) =>
    ({ children, ...props }: any) =>
      ReactInner.createElement(View, { ...props, testID: props.testID ?? name }, children);
  const Svg = make('Svg');
  return {
    __esModule: true,
    default: Svg,
    Svg,
    Path: make('Path'),
    Circle: make('Circle'),
    Rect: make('Rect'),
    Line: make('Line'),
    Polygon: make('Polygon'),
    Polyline: make('Polyline'),
    G: make('G'),
    Defs: make('Defs'),
    LinearGradient: make('LinearGradient'),
    RadialGradient: make('RadialGradient'),
    Stop: make('Stop'),
    ClipPath: make('ClipPath'),
    Mask: make('Mask'),
    Ellipse: make('Ellipse'),
    Text: make('SvgText'),
    TSpan: make('TSpan'),
  };
});
