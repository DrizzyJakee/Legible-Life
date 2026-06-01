import { tokens } from '@legible/ui';
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '../../src/auth/useSession';
import { Bell } from '../../src/components/Bell';
import { ROUTES, toHref } from '../../src/routes';
import { TABS } from '../../src/tabs';
import { FAB, Icon, type IconName, Logo } from '../../src/ui';

/**
 * Locked five-tab nav, re-skinned by the design refresh: line-icon tabs with the
 * locked order, a center orange compose FAB in the `plus` slot, the brand logo in
 * the Home header, and the bell top-right. `src/tabs.ts` stays the single source
 * of truth; the tab-shell render test verifies the labels/order (P1f) against it.
 *
 * The FAB reuses the plus tab's default navigation (`onPress`), so the compose
 * entry behaves exactly as before — only the button is restyled. It is centered
 * in its slot and lifted a touch so it reads as a raised action.
 */
function CenterFab({ onPress }: { onPress: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ marginTop: -6 }}>
        <FAB testID="tab-fab" accessibilityLabel="Rate something" onPress={onPress} size={50} />
      </View>
    </View>
  );
}

export default function TabsLayout() {
  // Respect the bottom safe-area inset (home indicator). Setting a fixed height
  // alone clips the labels off-screen on notched devices; add the inset to both
  // the height and the bottom padding so the bar sits above the indicator.
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();

  if (!loading && !session) {
    return <Redirect href={toHref(ROUTES.welcome)} />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: tokens.color.background },
        headerShadowVisible: false,
        headerTitleStyle: {
          color: tokens.color.text,
          fontFamily: tokens.fontFamily.semibold,
          fontWeight: tokens.fontWeight.semibold,
        },
        headerRight: () => <Bell />,
        tabBarActiveTintColor: tokens.color.accent,
        tabBarInactiveTintColor: tokens.color.textMuted,
        tabBarLabelStyle: {
          fontFamily: tokens.fontFamily.medium,
          fontSize: 11,
        },
        tabBarStyle: {
          backgroundColor: tokens.color.surface,
          borderTopWidth: 0,
          borderTopLeftRadius: tokens.radius.xl,
          borderTopRightRadius: tokens.radius.xl,
          height: 60 + insets.bottom,
          paddingTop: 7,
          paddingBottom: Math.max(insets.bottom, 7),
          position: 'absolute',
          left: 8,
          right: 8,
          bottom: 0,
          ...tokens.elevation.sheet,
        },
      }}
    >
      {TABS.map((tab) => {
        const isHome = tab.route === 'home';
        const isSearch = tab.route === 'search';
        const isPlus = tab.route === 'plus';
        const isLists = tab.route === 'lists';
        const isProfile = tab.route === 'profile';
        return (
          <Tabs.Screen
            key={tab.route}
            name={tab.route}
            options={{
              title: tab.label,
              tabBarLabel: tab.label,
              tabBarIcon: ({ color, focused }) => {
                const iconName: IconName =
                  focused && tab.icon === 'home'
                    ? 'home-filled'
                    : focused && tab.icon === 'profile'
                      ? 'profile-filled'
                      : tab.icon;
                return <Icon name={iconName} size={24} color={color} />;
              },
              ...(isHome
                ? {
                    headerShown: false,
                    headerTitle: () => <Logo size={22} />,
                    headerTitleAlign: 'left' as const,
                  }
                : {}),
              ...(isSearch ? { headerShown: false } : {}),
              ...(isLists ? { headerShown: false } : {}),
              ...(isProfile ? { headerShown: false } : {}),
              ...(isPlus
                ? {
                    headerShown: false,
                    tabBarButton: (props) => (
                      <CenterFab onPress={() => props.onPress?.(undefined as never)} />
                    ),
                  }
                : {}),
            }}
          />
        );
      })}
      <Tabs.Screen name="profile-network" options={{ href: null, headerShown: false }} />
      <Tabs.Screen name="ratings" options={{ href: null, headerShown: false }} />
    </Tabs>
  );
}
