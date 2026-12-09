import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

// The welcome screen lives at /welcome (not /) so it never collides with the home tab.
export const unstable_settings = { initialRouteName: 'welcome' };

export default function AuthLayout() {
  const { c } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: 'slide_from_right' }} />;
}
