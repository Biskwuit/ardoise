import { router } from 'expo-router';
import { ReactNode, useState } from 'react';
import { RefreshControl, ScrollView, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';
import { IconButton } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

/** Simple screen: small top app bar (title + optional subtitle), scrollable content. */
export function Screen({
  title,
  subtitle,
  back,
  actions,
  children,
  onRefresh,
  refreshing = false,
  scroll = true,
  contentStyle,
  header,
  fab,
  stale,
  inTabs,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  scroll?: boolean;
  contentStyle?: ViewStyle;
  /** content rendered under the app bar (chips, selectors) */
  header?: ReactNode;
  fab?: ReactNode;
  /** show the "offline / cached" notice */
  stale?: boolean;
  /** inside the tab navigator (nav bar already handles the bottom inset) */
  inTabs?: boolean;
}) {
  const { c } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [scrolled, setScrolled] = useState(false);

  const bar = (
    <View style={{ paddingTop: insets.top, backgroundColor: c.background, borderBottomWidth: scrolled ? 0.5 : 0, borderBottomColor: c.outlineVariant }}>
      <View style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 4 }}>
        {back ? <IconButton icon="arrow-left" onPress={() => router.back()} accessibilityLabel="Back" /> : <View style={{ width: 12 }} />}
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Text numberOfLines={1} style={{ fontFamily: 'Fixel-SemiBold', fontSize: back ? 19 : 26, lineHeight: back ? 25 : 32 }}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actions}
      </View>
    </View>
  );

  const staleNotice = stale ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: c.surfaceContainerHigh }}>
      <Icon name="cloud-off-outline" size={18} />
      <Text variant="bodySmall" color="onSurfaceVariant">
        {t('common.offline')}
      </Text>
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {bar}
      {scroll ? (
        <ScrollView
          onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 4)}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ paddingTop: 4, paddingBottom: (inTabs ? 0 : insets.bottom) + (fab ? 96 : 24) }, contentStyle]}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[c.primary]} progressBackgroundColor={c.surfaceContainerHigh} tintColor={c.primary} />
            ) : undefined
          }>
          {staleNotice}
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>
          {staleNotice}
          {header}
          {children}
        </View>
      )}
      {fab ? <View style={{ position: 'absolute', right: 16, bottom: (inTabs ? 0 : insets.bottom) + 16 }}>{fab}</View> : null}
    </View>
  );
}
