// Expo push-token registration (project L3). Best-effort: requests notification
// permission, resolves the device's Expo push token, and registers it with the
// `notifications` edge function. NEVER throws — a denied permission, a simulator
// (no device), or a network error returns null and the app continues. Live iOS
// delivery needs an EAS dev build + APNs credentials (M-push-device).

import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { registerPushToken } from '../api/notifications';

export async function registerForPushNotifications(accessToken: string): Promise<string | null> {
  try {
    if (!Device.isDevice) return null;

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') return null;

    const tokenResult = await Notifications.getExpoPushTokenAsync();
    const expoToken = tokenResult.data;
    if (!expoToken) return null;

    const platform = Platform.OS === 'android' ? 'android' : 'ios';
    await registerPushToken(accessToken, { token: expoToken, platform });
    return expoToken;
  } catch {
    // Best-effort: never block the app on push registration.
    return null;
  }
}
