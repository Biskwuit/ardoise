import { Tabs } from 'expo-router';

import { NavBar } from '@/components/NavBar';
import { useI18n } from '@/i18n';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const { t } = useI18n();
  const { c } = useTheme();
  const canteen = useSettings((s) => s.canteenEnabled);

  return (
    <Tabs
      tabBar={(props) => <NavBar {...props} hidden={canteen ? [] : ['canteen']} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background }, animation: 'shift' }}>
      <Tabs.Screen name="index" options={{ title: t('tab.home') }} />
      <Tabs.Screen name="timetable" options={{ title: t('tab.timetable') }} />
      <Tabs.Screen name="homework" options={{ title: t('tab.homework') }} />
      <Tabs.Screen name="grades" options={{ title: t('tab.grades') }} />
      <Tabs.Screen name="canteen" options={{ title: t('tab.canteen'), href: canteen ? undefined : null }} />
    </Tabs>
  );
}
