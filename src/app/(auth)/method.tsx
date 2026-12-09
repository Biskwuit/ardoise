import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ButtonGroup, ListGroup, ListItem, Screen, SectionHeader } from '@/components/m3';
import { useI18n } from '@/i18n';

export default function MethodScreen() {
  const { t } = useI18n();
  const [kind, setKind] = useState<'6' | '7'>('6');
  return (
    <Screen title={t('auth.methodTitle')} back>
      <SectionHeader title={t('auth.kind')} style={{ marginTop: 0 }} />
      <View style={{ paddingHorizontal: 16 }}>
        <ButtonGroup
          value={kind}
          onChange={setKind}
          options={[
            { value: '6', label: t('auth.kind.student') },
            { value: '7', label: t('auth.kind.parent') },
          ]}
        />
      </View>
      <SectionHeader title={t('auth.webTitle')} />
      <ListGroup>
        <ListItem segmented first icon="qrcode-scan" title={t('auth.method.qr')} subtitle={t('auth.method.qrDesc')} onPress={() => router.push('/(auth)/qr')} />
        <ListItem segmented icon="crosshairs-gps" title={t('auth.method.geo')} subtitle={t('auth.method.geoDesc')} onPress={() => router.push({ pathname: '/(auth)/geo', params: { kind, mode: 'gps' } })} />
        <ListItem segmented icon="magnify" title={t('auth.method.search')} subtitle={t('auth.method.searchDesc')} onPress={() => router.push({ pathname: '/(auth)/geo', params: { kind, mode: 'city' } })} />
        <ListItem segmented last icon="link-variant" title={t('auth.method.url')} subtitle={t('auth.method.urlDesc')} onPress={() => router.push({ pathname: '/(auth)/url', params: { kind } })} />
      </ListGroup>
    </Screen>
  );
}
