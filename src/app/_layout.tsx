import '@/lib/background';

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';

import { SnackbarHost } from '@/components/m3';
import { queryClient } from '@/pronote/queries';
import { useAccounts } from '@/store/accounts';
import { M3ThemeProvider, useTheme } from '@/theme';
import { FONTS } from '@/theme/tokens';
import { setupNotifications } from '@/lib/notifications';

SplashScreen.preventAutoHideAsync().catch(() => {});

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'ardoise-query-cache', throttleTime: 2000 });

function Navigator() {
  const { c, dark } = useTheme();
  const hydrated = useAccounts((s) => s.hydrated);
  const hasAccount = useAccounts((s) => s.accounts.length > 0 && !!s.activeId);
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const ready = hydrated && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.background).catch(() => {});
  }, [c.background]);
  useEffect(() => {
    if (hasAccount) setupNotifications().catch(() => {});
  }, [hasAccount]);

  const navTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: c.background, card: c.surfaceContainer, text: c.onSurface, primary: c.primary, border: c.outlineVariant },
    };
  }, [dark, c]);

  if (!ready) return null;

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: 'fade_from_bottom' }}>
        <Stack.Protected guard={hasAccount}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Screen name="(auth)" />
      </Stack>
      <SnackbarHost />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: 1000 * 60 * 60 * 24 * 14, buster: 'v1' }}>
      <M3ThemeProvider>
        <Navigator />
      </M3ThemeProvider>
    </PersistQueryClientProvider>
  );
}
