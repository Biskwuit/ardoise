import * as Haptics from 'expo-haptics';
import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Icon, IconName, Text } from '@/components/m3';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Icon pair (focused, idle) and accent color per tab. */
export const TABS: Record<string, { icon: [IconName, IconName]; color: string }> = {
  index: { icon: ['home', 'home-outline'], color: '#29947A' },
  timetable: { icon: ['calendar-blank', 'calendar-blank-outline'], color: '#0065A8' },
  homework: { icon: ['book-check', 'book-check-outline'], color: '#2A937A' },
  grades: { icon: ['chart-box', 'chart-box-outline'], color: '#A84700' },
  canteen: { icon: ['silverware-fork-knife', 'silverware-fork-knife'], color: '#C8641E' },
};

export function NavBar({ state, descriptors, emitter, navigateToTab, badges, hidden = [] }: TabBarProps & { badges?: Record<string, number>; hidden?: string[] }) {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surfaceContainer, borderTopWidth: 0.5, borderTopColor: dark ? '#333333' : '#d5d5d5', paddingBottom: insets.bottom, paddingHorizontal: 8 }}>
      {state.routes.map((route, index) => {
        if (hidden.includes(route.name)) return null;
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const tab = TABS[route.name] ?? { icon: ['circle', 'circle-outline'], color: c.primary };
        const badge = badges?.[route.name];
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 10, gap: 4 }}>
            <View style={{ width: 60, height: 32, alignItems: 'center', justifyContent: 'center' }}>
              <View
                collapsable={false}
                style={{ position: 'absolute', top: 0, left: 0, width: 60, height: 32, borderRadius: 16, overflow: 'hidden', backgroundColor: withAlpha(tab.color, dark ? 0.35 : 0.16), opacity: focused ? 1 : 0 }}
              />
              <Icon name={focused ? tab.icon[0] : tab.icon[1]} size={24} color={focused ? (dark ? '#FFFFFF' : tab.color) : c.onSurfaceVariant} />
              {badge ? (
                <View style={{ position: 'absolute', top: -2, right: 8 }}>
                  <Badge count={badge} />
                </View>
              ) : null}
            </View>
            <Text numberOfLines={1} style={{ fontFamily: 'Fixel-SemiBold', fontSize: 13, lineHeight: 16, color: focused ? c.onSurface : c.onSurfaceVariant }}>
              {(options.title as string) ?? route.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
