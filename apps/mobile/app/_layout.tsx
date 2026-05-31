import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { tokens } from '@legible/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useContext, useEffect } from 'react';

import { SessionContext, SessionProvider } from '../src/auth/SessionProvider';
import { registerForPushNotifications } from '../src/lib/push';

const queryClient = new QueryClient();

// Hold the splash until the Inter brand faces resolve, then reveal — but never
// block forever: we also hide on font error, and the tree renders regardless
// (System is the fallback face until Inter loads).
void SplashScreen.preventAutoHideAsync();

/**
 * Registers this device's Expo push token once a session exists (project L3).
 * Best-effort and non-blocking — renders nothing.
 */
function PushRegistrar(): null {
  const ctx = useContext(SessionContext);
  const token = ctx?.session?.access_token ?? null;
  useEffect(() => {
    if (token) void registerForPushNotifications(token);
  }, [token]);
  return null;
}

/**
 * Root layout. Wraps the app in the TanStack Query + Supabase session providers,
 * then declares the navigation stack: the auth group, the tabs shell, and the
 * profile/social detail routes. The auth gate lives in app/index.tsx.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <PushRegistrar />
        <StatusBar style="dark" backgroundColor={tokens.color.background} />
        <Stack
          screenOptions={{
            headerBackButtonDisplayMode: 'minimal',
            headerBackTitle: '',
            headerStyle: { backgroundColor: tokens.color.background },
            headerTitleStyle: {
              color: tokens.color.text,
              fontWeight: tokens.fontWeight.semibold,
            },
            contentStyle: { backgroundColor: tokens.color.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen
            name="edit-profile"
            options={{ title: 'Edit Profile', presentation: 'modal' }}
          />
          <Stack.Screen name="friends" options={{ title: 'Friends' }} />
          <Stack.Screen name="blocked" options={{ title: 'Blocked & Muted' }} />
          <Stack.Screen name="create-picker" options={{ title: 'Create', presentation: 'modal' }} />
          <Stack.Screen name="posts/[id]" options={{ title: 'Post' }} />
          <Stack.Screen name="profiles/[username]" options={{ title: 'Profile' }} />
          <Stack.Screen name="rate" options={{ title: 'Rate', presentation: 'modal' }} />
          <Stack.Screen name="lists/[id]/index" options={{ title: 'List' }} />
          <Stack.Screen
            name="lists/[id]/edit"
            options={{ title: 'Edit List', presentation: 'modal' }}
          />
          <Stack.Screen name="lists/new" options={{ title: 'New List', presentation: 'modal' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        </Stack>
      </SessionProvider>
    </QueryClientProvider>
  );
}
