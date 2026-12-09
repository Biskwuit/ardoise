import { View, ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, IconName } from './Icon';
import { LoadingIndicator } from './LoadingIndicator';
import { MorphPressable } from './Pressable';
import { Text } from './Text';

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'elevated' | 'error';
type Size = 'xs' | 's' | 'm' | 'l';

const SIZES: Record<Size, { h: number; px: number; icon: number; type: 'labelLarge' | 'titleMedium' | 'titleLarge' }> = {
  xs: { h: 32, px: 12, icon: 18, type: 'labelLarge' },
  s: { h: 40, px: 16, icon: 20, type: 'labelLarge' },
  m: { h: 56, px: 24, icon: 24, type: 'titleMedium' },
  l: { h: 96, px: 48, icon: 32, type: 'titleLarge' },
};

export function Button({
  label,
  onPress,
  variant = 'filled',
  size = 's',
  icon,
  disabled,
  loading,
  square,
  style,
  full,
}: {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  /** M3 Expressive "square" button shape instead of round */
  square?: boolean;
  style?: ViewStyle;
  full?: boolean;
}) {
  const { c, shape } = useTheme();
  const s = SIZES[size];
  const bg = {
    filled: c.primary,
    tonal: c.secondaryContainer,
    outlined: 'transparent',
    text: 'transparent',
    elevated: c.surfaceContainerLow,
    error: c.error,
  }[variant];
  const fg = {
    filled: c.onPrimary,
    tonal: c.onSecondaryContainer,
    outlined: c.onSurfaceVariant,
    text: c.primary,
    elevated: c.primary,
    error: c.onError,
  }[variant];
  const radius = square ? (size === 'l' ? shape.extraLarge : size === 'm' ? shape.large : shape.medium) : s.h / 2;
  const pressedRadius = size === 'l' ? shape.large : size === 'm' ? shape.medium : shape.small;

  return (
    <MorphPressable
      onPress={onPress}
      disabled={disabled || loading}
      radius={radius}
      pressedRadius={pressedRadius}
      haptic
      style={[
        {
          height: s.h,
          paddingHorizontal: variant === 'text' ? 12 : s.px,
          backgroundColor: bg,
          borderWidth: variant === 'outlined' ? 1 : 0,
          borderColor: c.outlineVariant,
          alignSelf: full ? 'stretch' : 'flex-start',
          justifyContent: 'center',
          elevation: variant === 'elevated' ? 1 : 0,
        },
        style,
      ]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {loading ? <LoadingIndicator size={s.icon} color={fg} /> : icon ? <Icon name={icon} size={s.icon} color={fg} /> : null}
        <Text variant={s.type} color={fg} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </MorphPressable>
  );
}

export function IconButton({
  icon,
  onPress,
  variant = 'standard',
  size = 40,
  selected,
  disabled,
  color,
  accessibilityLabel,
}: {
  icon: IconName;
  onPress?: () => void;
  variant?: 'standard' | 'filled' | 'tonal' | 'outlined';
  size?: number;
  selected?: boolean;
  disabled?: boolean;
  color?: string;
  accessibilityLabel?: string;
}) {
  const { c, shape } = useTheme();
  const bg =
    variant === 'filled'
      ? selected === false ? c.surfaceContainerHighest : c.primary
      : variant === 'tonal'
        ? selected ? c.secondary : c.secondaryContainer
        : selected && variant === 'outlined' ? c.inverseSurface : 'transparent';
  const fg =
    color ??
    (variant === 'filled'
      ? selected === false ? c.primary : c.onPrimary
      : variant === 'tonal'
        ? selected ? c.onSecondary : c.onSecondaryContainer
        : selected ? (variant === 'outlined' ? c.inverseOnSurface : c.primary) : c.onSurfaceVariant);
  return (
    <MorphPressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      radius={selected ? shape.medium : size / 2}
      pressedRadius={shape.small}
      haptic
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg,
        borderWidth: variant === 'outlined' && !selected ? 1 : 0,
        borderColor: c.outlineVariant,
      }}>
      <Icon name={icon} size={Math.round(size * 0.6)} color={fg} />
    </MorphPressable>
  );
}

export function FAB({
  icon,
  label,
  onPress,
  variant = 'primary',
  style,
}: {
  icon: IconName;
  label?: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'tertiary' | 'surface';
  style?: ViewStyle;
}) {
  const { c, shape } = useTheme();
  const bg = { primary: c.primaryContainer, secondary: c.secondaryContainer, tertiary: c.tertiaryContainer, surface: c.surfaceContainerHigh }[variant];
  const fg = { primary: c.onPrimaryContainer, secondary: c.onSecondaryContainer, tertiary: c.onTertiaryContainer, surface: c.primary }[variant];
  return (
    <MorphPressable
      onPress={onPress}
      radius={shape.large}
      pressedRadius={shape.extraLarge}
      haptic
      style={[
        {
          height: 56,
          minWidth: 56,
          paddingHorizontal: label ? 20 : 0,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 12,
          elevation: 3,
          shadowColor: '#000',
          shadowOpacity: 0.15,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 3 },
        },
        style,
      ]}>
      <Icon name={icon} size={24} color={fg} />
      {label ? (
        <Text variant="titleMedium" color={fg}>
          {label}
        </Text>
      ) : null}
    </MorphPressable>
  );
}
