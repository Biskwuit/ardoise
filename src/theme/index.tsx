import { createContext, ReactNode, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/store/settings';
import { buildColorScheme, ColorScheme } from './colors';
import { motion, shape, space, type } from './tokens';

export type Theme = {
  dark: boolean;
  c: ColorScheme;
  type: typeof type;
  shape: typeof shape;
  motion: typeof motion;
  space: typeof space;
};

const ThemeCtx = createContext<Theme | null>(null);

export function M3ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const { themeMode, seed, variant, pureBlack } = useSettings();
  const dark = themeMode === 'system' ? system === 'dark' : themeMode === 'dark';

  const theme = useMemo<Theme>(() => {
    let c = buildColorScheme(seed, dark, variant);
    // Grouped-list look: grey page, plain white (or near-black) rows.
    const bg = dark ? (pureBlack ? '#000000' : '#0B0B0C') : '#F2F2F7';
    const element = dark ? '#161618' : '#FFFFFF';
    c = {
      ...c,
      background: bg,
      surface: bg,
      surfaceContainerLowest: element,
      surfaceContainerLow: element,
      surfaceContainer: dark ? '#1C1C1F' : '#FFFFFF',
      onSurface: dark ? '#FFFFFF' : '#000000',
    };
    return { dark, c, type, shape, motion, space };
  }, [seed, dark, variant, pureBlack]);

  return <ThemeCtx.Provider value={theme}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): Theme {
  const t = useContext(ThemeCtx);
  if (!t) throw new Error('useTheme outside M3ThemeProvider');
  return t;
}
