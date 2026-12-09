import { ReactNode } from 'react';
import { View, ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, IconName } from './Icon';
import { MorphPressable } from './Pressable';
import { Text } from './Text';

export function ListItem({
  title,
  subtitle,
  overline,
  icon,
  leading,
  trailing,
  onPress,
  lines = 2,
  style,
  segmented,
  first,
  last,
}: {
  title: string;
  subtitle?: string;
  overline?: string;
  icon?: IconName;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  lines?: number;
  style?: ViewStyle;
  /** M3 Expressive segmented list: grouped items with large outer & small inner corners */
  segmented?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  const { c } = useTheme();
  const big = 12;
  const small = 6;
  const corners: ViewStyle = segmented
    ? {
        borderTopLeftRadius: first ? big : small,
        borderTopRightRadius: first ? big : small,
        borderBottomLeftRadius: last ? big : small,
        borderBottomRightRadius: last ? big : small,
        backgroundColor: c.surfaceContainerLow,
        marginBottom: last ? 0 : 3,
      }
    : {};
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 }}>
      {leading ?? (icon ? <Icon name={icon} size={24} color="onSurface" /> : null)}
      <View style={{ flex: 1 }}>
        {overline ? (
          <Text variant="labelMedium" color="onSurfaceVariant">
            {overline}
          </Text>
        ) : null}
        <Text numberOfLines={lines} style={{ fontFamily: 'Fixel-SemiBold', fontSize: 16, lineHeight: 21 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={lines} style={{ fontSize: 15, lineHeight: 20, opacity: 0.6 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
  if (!onPress) return <View style={[corners, { overflow: 'hidden' }, style]}>{content}</View>;
  return (
    <MorphPressable onPress={onPress} radius={0} scale={1} style={[corners, style]}>
      {content}
    </MorphPressable>
  );
}

/** Wraps children ListItems in a segmented group. */
export function ListGroup({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ marginHorizontal: 16, borderRadius: 12, overflow: 'hidden' }, style]}>{children}</View>;
}
