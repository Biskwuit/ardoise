import { ReactNode } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { MorphPressable } from './Pressable';

type Variant = 'filled' | 'elevated' | 'outlined' | 'primary' | 'secondary' | 'tertiary' | 'error';

export function Card({
  children,
  onPress,
  onLongPress,
  variant = 'filled',
  style,
  radius,
  padding = 16,
  color,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  variant?: Variant;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  padding?: number;
  color?: string;
}) {
  const { c, shape } = useTheme();
  const bg =
    color ??
    {
      filled: c.surfaceContainerLow,
      elevated: c.surfaceContainerLow,
      outlined: c.surface,
      primary: c.primaryContainer,
      secondary: c.secondaryContainer,
      tertiary: c.tertiaryContainer,
      error: c.errorContainer,
    }[variant];
  const r = Math.min(radius ?? shape.medium, 16);
  const base: ViewStyle = {
    backgroundColor: bg,
    padding,
    borderWidth: variant === 'outlined' ? 1 : 0,
    borderColor: c.outlineVariant,
    elevation: variant === 'elevated' ? 1 : 0,
    shadowColor: variant === 'elevated' ? '#000' : undefined,
    shadowOpacity: variant === 'elevated' ? 0.08 : 0,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  };
  if (!onPress && !onLongPress) return <View style={[base, { borderRadius: r }, style]}>{children}</View>;
  return (
    <MorphPressable onPress={onPress} onLongPress={onLongPress} radius={r} scale={1} style={[base, style]}>
      {children}
    </MorphPressable>
  );
}
