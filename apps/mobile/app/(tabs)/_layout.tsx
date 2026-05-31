import { tokens } from '@legible/ui';
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '../../src/auth/useSession';
import { Bell } from '../../src/components/Bell';
import { ROUTES, toHref } from '../../src/routes';
import { TABS } from '../../src/tabs';
import { FAB, Icon, Logo } from '../../src/ui';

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
        <FAB testID="tab-fab" accessibilityLabel="Rate something" onPress={onPress} />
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
          fontSize: tokens.fontSize.xs,
        },
        tabBarStyle: {
          backgroundColor: tokens.color.surface,
          borderTopColor: tokens.color.border,
          height: 60 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      }}
    >
      {TABS.map((tab) => {
        const isHome = tab.route === 'home';
        const isPlus = tab.route === 'plus';
        return (
          <Tabs.Screen
            key={tab.route}
            name={tab.route}
            options={{
              title: tab.label,
              tabBarLabel: tab.label,
              tabBarIcon: ({ color }) => <Icon name={tab.icon} size={24} color={color} />,
              ...(isHome
                ? { headerTitle: () => <Logo size={22} />, headerTitleAlign: 'left' as const }
                : {}),
              ...(isPlus
                ? {
                    tabBarButton: (props) => (
                      <CenterFab onPress={() => props.onPress?.(undefined as never)} />
                    ),
                  }
                : {}),
            }}
          />
        );
      })}
    </Tabs>
  );
}
