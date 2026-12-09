import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { Icon } from './Icon';

export function Switch({ value, onValueChange, disabled }: { value: boolean; onValueChange: (v: boolean) => void; disabled?: boolean }) {
  const { c, motion } = useTheme();
  const v = useSharedValue(value ? 1 : 0);
  const press = useSharedValue(0);
  useEffect(() => {
    v.value = withSpring(value ? 1 : 0, motion.fastSpatial);
  }, [value, v, motion]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(v.value, [0, 1], [c.surfaceContainerHighest, c.primary]),
    borderColor: interpolateColor(v.value, [0, 1], [c.outline, c.primary]),
  }));
  const thumb = useAnimatedStyle(() => {
    const size = press.value ? 28 : 16 + 8 * v.value;
    return {
      width: size,
      height: size,
      borderRadius: size / 2,
      transform: [{ translateX: 4 + v.value * 20 + (28 - size) / 2 - 2 }],
      backgroundColor: interpolateColor(v.value, [0, 1], [c.outline, c.onPrimary]),
    };
  });

  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      onPressIn={() => (press.value = 1)}
      onPressOut={() => (press.value = 0)}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onValueChange(!value);
      }}
      style={{ opacity: disabled ? 0.38 : 1 }}>
      <Animated.View style={[{ width: 52, height: 32, borderRadius: 16, borderWidth: 2, justifyContent: 'center' }, track]}>
        <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, thumb]}>
          {value ? <Icon name="check" size={16} color="onPrimaryContainer" /> : null}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
