import { useState } from 'react';
import { View } from 'react-native';

import { Button, ButtonGroup, Card, Icon, ListGroup, ListItem, Screen, SectionHeader, snack, Switch, Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import { notify, requestNotificationPermission, setupNotifications } from '@/lib/notifications';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

export default function NotificationSettings() {
  const { t } = useI18n();
  const { c } = useTheme();
  const prefs = useSettings((s) => s.notifications);
  const setNotif = useSettings((s) => s.setNotif);
  const [denied, setDenied] = useState(false);

  const toggleAll = async (v: boolean) => {
    if (v) {
      const ok = await requestNotificationPermission();
      if (!ok) {
        setDenied(true);
        return;
      }
    }
    setDenied(false);
    setNotif({ enabled: v });
    setupNotifications().catch((e) => snack(String(e)));
  };

  const rows: [keyof typeof prefs, string, Parameters<typeof Icon>[0]['name']][] = [
    ['grades', t('set.notif.grades'), 'chart-box-outline'],
    ['homework', t('set.notif.homework'), 'book-open-page-variant-outline'],
    ['dailySummary', t('set.notif.summary'), 'weather-sunset'],
  ];

  return (
    <Screen title={t('set.notifications')} back>
      <Card color={prefs.enabled ? c.primaryContainer : c.surfaceContainerHighest} radius={36} style={{ marginHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Icon name={prefs.enabled ? 'bell-ring' : 'bell-off-outline'} size={28} color={prefs.enabled ? 'onPrimaryContainer' : 'onSurfaceVariant'} />
          <Text variant="titleMediumEmph" style={{ flex: 1 }} color={prefs.enabled ? 'onPrimaryContainer' : 'onSurface'}>
            {t('set.notif.enable')}
          </Text>
          <Switch value={prefs.enabled} onValueChange={toggleAll} />
        </View>
      </Card>
      {denied ? (
        <Text variant="bodySmall" color="error" style={{ marginHorizontal: 24, marginTop: 8 }}>
          {t('set.notif.denied')}
        </Text>
      ) : null}
      <View style={{ opacity: prefs.enabled ? 1 : 0.5 }} pointerEvents={prefs.enabled ? 'auto' : 'none'}>
        <ListGroup style={{ marginTop: 16 }}>
          {rows.map(([k, label, icon], i) => (
            <ListItem key={k} segmented first={i === 0} last={i === rows.length - 1} icon={icon} title={label} trailing={<Switch value={!!prefs[k]} onValueChange={(v) => setNotif({ [k]: v })} />} />
          ))}
        </ListGroup>
        <SectionHeader title={t('set.notif.hour')} />
        <View style={{ paddingHorizontal: 16 }}>
          <ButtonGroup
            value={String(prefs.summaryHour)}
            onChange={(v) => setNotif({ summaryHour: Number(v) })}
            options={['16', '17', '18', '19', '20', '21'].map((h) => ({ value: h, label: `${h}h` }))}
          />
        </View>
        <View style={{ padding: 16, gap: 12 }}>
          <Button label={t('set.notif.test')} icon="bell-plus-outline" variant="tonal" full onPress={() => notify('Ardoise', t('notif.test'))} />
          <Text variant="bodySmall" color="onSurfaceVariant">
            {t('set.notif.bgNote')}
          </Text>
        </View>
      </View>
    </Screen>
  );
}
