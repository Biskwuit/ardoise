import { Platform, TextStyle } from 'react-native';

/** M3 Expressive type scale: bolder emphasised variants for headlines & titles. */
// Fixel Text (OFL), one family per weight so Android renders the right cut.
export const FONTS = {
  'Fixel-Regular': require('../../assets/fonts/FixelText-Regular.ttf'),
  'Fixel-Medium': require('../../assets/fonts/FixelText-Medium.ttf'),
  'Fixel-SemiBold': require('../../assets/fonts/FixelText-SemiBold.ttf'),
  'Fixel-Bold': require('../../assets/fonts/FixelText-Bold.ttf'),
};
export const familyFor = (weight: TextStyle['fontWeight']) => {
  const w = Number(weight ?? 400);
  return w >= 700 ? 'Fixel-Bold' : w >= 600 ? 'Fixel-SemiBold' : w >= 500 ? 'Fixel-Medium' : 'Fixel-Regular';
};

const t = (size: number, line: number, weight: TextStyle['fontWeight'], tracking = 0): TextStyle => ({
  fontFamily: familyFor(weight),
  fontSize: size,
  lineHeight: line,
  fontWeight: Platform.OS === 'ios' ? weight : undefined,
  letterSpacing: tracking === 0 ? 0 : Math.min(tracking, 0.2),
});

export const type = {
  displayLarge: t(57, 64, '400', -0.25),
  displayMedium: t(45, 52, '400'),
  displaySmall: t(36, 44, '400'),
  displayLargeEmph: t(57, 64, '800', -1),
  displayMediumEmph: t(45, 52, '800', -0.5),
  displaySmallEmph: t(36, 44, '800', -0.5),
  headlineLarge: t(32, 40, '400'),
  headlineMedium: t(28, 36, '400'),
  headlineSmall: t(24, 32, '400'),
  headlineLargeEmph: t(32, 40, '800', -0.5),
  headlineMediumEmph: t(28, 36, '800', -0.25),
  headlineSmallEmph: t(24, 32, '700'),
  titleLarge: t(22, 28, '500'),
  titleMedium: t(16, 24, '600', 0.15),
  titleSmall: t(14, 20, '600', 0.1),
  titleLargeEmph: t(22, 28, '800'),
  titleMediumEmph: t(16, 24, '800', 0.15),
  bodyLarge: t(16, 24, '400', 0.5),
  bodyMedium: t(14, 20, '400', 0.25),
  bodySmall: t(12, 16, '400', 0.4),
  labelLarge: t(14, 20, '600', 0.1),
  labelMedium: t(12, 16, '600', 0.5),
  labelSmall: t(11, 16, '600', 0.5),
  labelLargeEmph: t(14, 20, '800', 0.1),
} as const;

export type TypeToken = keyof typeof type;

/** M3 Expressive shape scale (corner radii). */
export const shape = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  largeIncreased: 20,
  extraLarge: 28,
  extraLargeIncreased: 32,
  extraExtraLarge: 48,
  full: 999,
} as const;

/** M3 Expressive motion: spatial (bouncy) and effects (no overshoot) springs. */
export const motion = {
  fastSpatial: { damping: 18, stiffness: 800, mass: 1 },
  defaultSpatial: { damping: 20, stiffness: 380, mass: 1 },
  slowSpatial: { damping: 22, stiffness: 200, mass: 1 },
  fastEffects: { damping: 60, stiffness: 1400, mass: 1 },
  defaultEffects: { damping: 60, stiffness: 1600, mass: 1 },
} as const;

export const space = (n: number) => n * 4;
