import { View, ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, IconName } from './Icon';
import { MorphPressable } from './Pressable';
import { Text } from './Text';

/** M3 Expressive connected button group: selected item morphs to a full pill. */
export function ButtonGroup<T extends string>({
  options,
  value,
  onChange,
  style,
  size = 40,
}: {
  options: { value: T; label?: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  style?: ViewStyle;
  size?: number;
}) {
  const { c, shape } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', gap: 2 }, style]}>
      {options.map((o, i) => {
        const sel = o.value === value;
        const first = i === 0;
        const last = i === options.length - 1;
        const outer = size / 2;
        const inner = shape.small;
        return (
          <MorphPressable
            key={o.value}
            onPress={() => onChange(o.value)}
            radius={sel ? outer : inner}
            pressedRadius={shape.small}
            haptic
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            style={{
              flex: 1,
              height: size,
              backgroundColor: sel ? c.primary : c.surfaceContainerHighest,
              borderTopLeftRadius: sel || first ? outer : inner,
              borderBottomLeftRadius: sel || first ? outer : inner,
              borderTopRightRadius: sel || last ? outer : inner,
              borderBottomRightRadius: sel || last ? outer : inner,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 6,
              paddingHorizontal: 8,
            }}>
            {o.icon ? <Icon name={sel && !o.label ? o.icon : o.icon} size={18} color={sel ? 'onPrimary' : 'onSurfaceVariant'} /> : null}
            {o.label ? (
              <Text variant="labelLarge" color={sel ? 'onPrimary' : 'onSurfaceVariant'} numberOfLines={1}>
                {o.label}
              </Text>
            ) : null}
          </MorphPressable>
        );
      })}
    </View>
  );
}
