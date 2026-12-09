import { Children, isValidElement, ReactNode } from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';

import { Text } from '@/components/m3';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

/**
 * Grouped list: rows separated by a 3px gap, 6px corners inside the group and
 * 12px on its outer corners.
 */
export function NList({ header, footer, children, style, containerStyle }: { header?: ReactNode; footer?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>; containerStyle?: StyleProp<ViewStyle> }) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[{ marginBottom: 16 }, style]}>
      {header ? <ListHeader>{header}</ListHeader> : null}
      <View style={[{ marginHorizontal: 16, gap: 3, borderRadius: 12, overflow: 'hidden' }, containerStyle]}>{items}</View>
      {footer ? (
        <Text variant="bodySmall" color="onSurfaceVariant" style={{ marginHorizontal: 32, marginTop: 6 }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export function ListHeader({ children }: { children: ReactNode }) {
  return typeof children === 'string' ? (
    <Text variant="labelMedium" color="onSurfaceVariant" style={{ marginHorizontal: 32, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.7 }}>
      {children}
    </Text>
  ) : (
    <View style={{ marginHorizontal: 16, marginBottom: 6 }}>{children}</View>
  );
}

export function NItem({
  leading,
  trailing,
  children,
  onPress,
  onLongPress,
  chevron,
  bg,
  style,
}: {
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  chevron?: boolean;
  bg?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      android_ripple={{ color: withAlpha(c.onSurface, 0.12), foreground: true }}
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 6, backgroundColor: bg ?? c.surfaceContainerLow, overflow: 'hidden' },
        pressed && !!onPress ? { opacity: 0.85 } : null,
        style,
      ]}>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>{children}</View>
      {trailing}
      {chevron ? <Text color="onSurfaceVariant">›</Text> : null}
    </Pressable>
  );
}

/** Text presets: h1 24, h2 19, h3 18, h4 16 semibold; p 16; p2 16 @ 60%; subtitle 13 @ 60%. */
const HEADINGS = {
  h1: { fontSize: 24, lineHeight: 30, fontFamily: 'Fixel-SemiBold' },
  h2: { fontSize: 19, lineHeight: 25, fontFamily: 'Fixel-SemiBold' },
  h3: { fontSize: 18, lineHeight: 24, fontFamily: 'Fixel-SemiBold' },
  h4: { fontSize: 16, lineHeight: 21, fontFamily: 'Fixel-SemiBold' },
  p: { fontSize: 16, lineHeight: 21, fontFamily: 'Fixel-Regular' },
  p2: { fontSize: 16, lineHeight: 21, fontFamily: 'Fixel-Regular', opacity: 0.6 },
  b: { fontSize: 16, lineHeight: 21, fontFamily: 'Fixel-SemiBold' },
  subtitle1: { fontSize: 13, lineHeight: 17, fontFamily: 'Fixel-Medium', opacity: 0.6 },
  subtitle2: { fontSize: 13, lineHeight: 17, fontFamily: 'Fixel-Regular', opacity: 0.6 },
  subtitle3: { fontSize: 13, lineHeight: 17, fontFamily: 'Fixel-Regular', opacity: 0.6, letterSpacing: 0.7, textTransform: 'uppercase' as const },
};

export function NText({ heading = 'p', children, style, numberOfLines, color }: { heading?: keyof typeof HEADINGS; children: ReactNode; style?: StyleProp<import('react-native').TextStyle>; numberOfLines?: number; color?: string }) {
  const { c } = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: color ?? c.onSurface }, HEADINGS[heading], style]}>
      {children}
    </Text>
  );
}

/** "Votre journée / mardi 9 décembre" style header with a round shortcut button. */
export function SectionTitle({ title, subtitle, icon, onPress }: { title: string; subtitle?: string; icon?: ReactNode; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 24, marginBottom: 10 }}>
      <View style={{ flex: 1 }}>
        <NText heading="h3">{title}</NText>
        {subtitle ? <NText heading="p2" style={{ fontSize: 15 }}>{subtitle}</NText> : null}
      </View>
      {icon ? (
        <Pressable onPress={onPress} hitSlop={8} style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(c.onSurface, 0.13) }}>
          {icon}
        </Pressable>
      ) : null}
    </View>
  );
}

/** White rounded container used for the home sections. */
export function SectionBox({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useTheme();
  return (
    <View style={[{ marginHorizontal: 16, borderRadius: 12, overflow: 'hidden', backgroundColor: c.surfaceContainerLow, borderWidth: dark ? 0 : 0.5, borderColor: '#d5d5d577' }, style]}>
      {children}
    </View>
  );
}
