import {
  argbFromHex,
  DynamicScheme,
  hexFromArgb,
  Hct,
  MaterialDynamicColors as M,
  SchemeExpressive,
  SchemeFidelity,
  SchemeMonochrome,
  SchemeTonalSpot,
  SchemeVibrant,
} from '@material/material-color-utilities';

export type SchemeVariant = 'tonalSpot' | 'expressive' | 'vibrant' | 'fidelity' | 'monochrome';

const roles = {
  primary: M.primary,
  onPrimary: M.onPrimary,
  primaryContainer: M.primaryContainer,
  onPrimaryContainer: M.onPrimaryContainer,
  secondary: M.secondary,
  onSecondary: M.onSecondary,
  secondaryContainer: M.secondaryContainer,
  onSecondaryContainer: M.onSecondaryContainer,
  tertiary: M.tertiary,
  onTertiary: M.onTertiary,
  tertiaryContainer: M.tertiaryContainer,
  onTertiaryContainer: M.onTertiaryContainer,
  error: M.error,
  onError: M.onError,
  errorContainer: M.errorContainer,
  onErrorContainer: M.onErrorContainer,
  background: M.background,
  onBackground: M.onBackground,
  surface: M.surface,
  onSurface: M.onSurface,
  surfaceVariant: M.surfaceVariant,
  onSurfaceVariant: M.onSurfaceVariant,
  surfaceDim: M.surfaceDim,
  surfaceBright: M.surfaceBright,
  surfaceContainerLowest: M.surfaceContainerLowest,
  surfaceContainerLow: M.surfaceContainerLow,
  surfaceContainer: M.surfaceContainer,
  surfaceContainerHigh: M.surfaceContainerHigh,
  surfaceContainerHighest: M.surfaceContainerHighest,
  inverseSurface: M.inverseSurface,
  inverseOnSurface: M.inverseOnSurface,
  inversePrimary: M.inversePrimary,
  outline: M.outline,
  outlineVariant: M.outlineVariant,
  scrim: M.scrim,
  shadow: M.shadow,
  primaryFixed: M.primaryFixed,
  primaryFixedDim: M.primaryFixedDim,
  onPrimaryFixed: M.onPrimaryFixed,
  onPrimaryFixedVariant: M.onPrimaryFixedVariant,
  secondaryFixed: M.secondaryFixed,
  onSecondaryFixed: M.onSecondaryFixed,
  tertiaryFixed: M.tertiaryFixed,
  tertiaryFixedDim: M.tertiaryFixedDim,
  onTertiaryFixed: M.onTertiaryFixed,
  onTertiaryFixedVariant: M.onTertiaryFixedVariant,
} as const;

export type ColorRole = keyof typeof roles;
export type ColorScheme = Record<ColorRole, string> & {
  success: string;
  onSuccess: string;
  successContainer: string;
  onSuccessContainer: string;
  warning: string;
  warningContainer: string;
  onWarningContainer: string;
};

function makeScheme(seed: string, dark: boolean, variant: SchemeVariant, contrast: number): DynamicScheme {
  const hct = Hct.fromInt(argbFromHex(seed));
  switch (variant) {
    case 'expressive':
      return new SchemeExpressive(hct, dark, contrast);
    case 'vibrant':
      return new SchemeVibrant(hct, dark, contrast);
    case 'fidelity':
      return new SchemeFidelity(hct, dark, contrast);
    case 'monochrome':
      return new SchemeMonochrome(hct, dark, contrast);
    default:
      return new SchemeTonalSpot(hct, dark, contrast);
  }
}

/** Harmonised accent palette for a fixed hue (used for success / warning). */
function accent(hex: string, dark: boolean) {
  const s = new SchemeFidelity(Hct.fromInt(argbFromHex(hex)), dark, 0);
  return {
    main: hexFromArgb(M.primary.getArgb(s)),
    on: hexFromArgb(M.onPrimary.getArgb(s)),
    container: hexFromArgb(M.primaryContainer.getArgb(s)),
    onContainer: hexFromArgb(M.onPrimaryContainer.getArgb(s)),
  };
}

const cache = new Map<string, ColorScheme>();

export function buildColorScheme(
  seed: string,
  dark: boolean,
  variant: SchemeVariant = 'tonalSpot',
  contrast = 0,
): ColorScheme {
  const key = `${seed}|${dark}|${variant}|${contrast}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const s = makeScheme(seed, dark, variant, contrast);
  const out = {} as ColorScheme;
  for (const [k, role] of Object.entries(roles)) {
    (out as Record<string, string>)[k] = hexFromArgb(role.getArgb(s));
  }
  const ok = accent('#2E7D32', dark);
  const warn = accent('#E8A317', dark);
  out.success = ok.main;
  out.onSuccess = ok.on;
  out.successContainer = ok.container;
  out.onSuccessContainer = ok.onContainer;
  out.warning = warn.main;
  out.warningContainer = warn.container;
  out.onWarningContainer = warn.onContainer;
  cache.set(key, out);
  return out;
}

/** Tonal container / on-container pair derived from any color (subject colors). */
export function tonalPair(hex: string, dark: boolean) {
  try {
    const hct = Hct.fromInt(argbFromHex(hex));
    const s = new SchemeFidelity(hct, dark, 0);
    return {
      main: hexFromArgb(M.primary.getArgb(s)),
      container: hexFromArgb(M.primaryContainer.getArgb(s)),
      onContainer: hexFromArgb(M.onPrimaryContainer.getArgb(s)),
    };
  } catch {
    return { main: hex, container: hex, onContainer: dark ? '#fff' : '#000' };
  }
}

export function withAlpha(hex: string, alpha: number) {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 7)}${a}`;
}

export const SEED_PRESETS = [
  '#32AB8E', '#6750A4', '#3F51B5', '#0061A4', '#006A6A', '#386A20', '#7C5800',
  '#9C4146', '#B3261E', '#C2185B', '#8E24AA', '#00897B', '#5D4037',
];
