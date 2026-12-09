import * as Haptics from 'expo-haptics';
import { ReactNode } from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

const APressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** resting corner radius */
  radius: number;
  /** corner radius while pressed (expressive shape morph) */
  pressedRadius?: number;
  scale?: number;
  rippleColor?: string;
  haptic?: boolean;
};

/** Pressable with M3 Expressive spring shape-morph + scale on press. */
export function MorphPressable({ radius, pressedRadius, scale = 0.97, rippleColor, haptic, style, children, onPressIn, onPressOut, onPress, disabled, ...rest }: Props) {
  const { c, motion } = useTheme();
  const pressed = useSharedValue(0);
  const target = pressedRadius ?? radius;

  const anim = useAnimatedStyle(() => ({
    borderRadius: radius + (target - radius) * pressed.value,
    transform: [{ scale: 1 - (1 - scale) * pressed.value }],
  }));

  return (
    <APressable
      {...rest}
      disabled={disabled}
      android_ripple={{ color: rippleColor ?? withAlpha(c.onSurface, 0.12), foreground: true }}
      onPressIn={(e) => {
        pressed.value = withSpring(1, motion.fastSpatial);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = withSpring(0, motion.defaultSpatial);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={[{ overflow: 'hidden', borderRadius: radius }, style, anim, disabled && { opacity: 0.38 }]}>
      {children}
    </APressable>
  );
}
