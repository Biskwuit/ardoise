import { ScrollView, View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, IconName } from './Icon';
import { MorphPressable } from './Pressable';
import { Text } from './Text';

export function Chip({
  label,
  selected,
  onPress,
  icon,
  color,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  color?: string;
}) {
  const { c, shape } = useTheme();
  return (
    <MorphPressable
      onPress={onPress}
      disabled={!onPress}
      radius={selected ? shape.large : shape.small}
      pressedRadius={shape.medium}
      haptic
      style={{
        height: 32,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected ? (color ?? c.secondaryContainer) : 'transparent',
        borderWidth: selected ? 0 : 1,
        borderColor: c.outlineVariant,
        opacity: 1,
      }}>
      {selected ? <Icon name="check" size={18} color="onSecondaryContainer" /> : icon ? <Icon name={icon} size={18} color="primary" /> : null}
      <Text variant="labelLarge" color={selected ? 'onSecondaryContainer' : 'onSurfaceVariant'}>
        {label}
      </Text>
    </MorphPressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {children}
    </ScrollView>
  );
}

/** Static tag / badge-like pill. */
export function Tag({ label, bg, fg, icon }: { label: string; bg: string; fg: string; icon?: IconName }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 24, borderRadius: 12, backgroundColor: bg, alignSelf: 'flex-start' }}>
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <Text variant="labelMedium" color={fg}>
        {label}
      </Text>
    </View>
  );
}
