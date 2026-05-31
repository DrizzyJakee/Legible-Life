import { Stack } from 'expo-router';

/** The auth group: welcome / sign-in / sign-up / username setup. No header. */
export default function AuthLayout() {
  return <Stack initialRouteName="welcome" screenOptions={{ headerShown: false }} />;
}
