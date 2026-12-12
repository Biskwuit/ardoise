import * as Location from 'expo-location';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { busErrorText, StopDepartures } from '@/components/Bus';
import { NItem, NList, NText, SectionBox } from '@/components/ui/List';
import { Button, Icon, Screen, snack, TextField } from '@/components/m3';
import { useI18n } from '@/i18n';
import { nearbyStops, relayHealth, searchStops, useLiveScreen, type StopResult } from '@/lib/bus';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

export default function BusScreen() {
  const { t } = useI18n();
  const { c } = useTheme();
  const live = useLiveScreen();
  const stops = useSettings((s) => s.busStops);
  const relay = useSettings((s) => s.busRelayUrl);
  const token = useSettings((s) => s.busToken);
  const set = useSettings((s) => s.set);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<StopResult[] | null>(null);
  const [busy, setBusy] = useState<'search' | 'near' | 'test' | null>(null);

  const run = async (kind: 'search' | 'near', fn: () => Promise<{ stops: StopResult[] }>) => {
    setBusy(kind);
    try {
      setResults((await fn()).stops);
    } catch (e) {
      snack(busErrorText(e, t));
    } finally {
      setBusy(null);
    }
  };
  const near = () =>
    run('near', async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('permission');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return nearbyStops(pos.coords.latitude, pos.coords.longitude);
    });
  const add = (s: StopResult) => {
    if (stops.some((x) => x.id === s.id)) return snack(t('bus.already'));
    set({ busStops: [...stops, { id: s.id, name: s.name, town: s.town }] });
    snack(t('bus.added'));
  };
  const remove = (id: string, name: string) =>
    Alert.alert(t('bus.removeTitle'), name, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('bus.remove'), style: 'destructive', onPress: () => set({ busStops: stops.filter((x) => x.id !== id) }) },
    ]);
  const test = async () => {
    setBusy('test');
    try {
      const h = await relayHealth();
      snack(h.keySet ? t('bus.relayOk', { used: h.usedToday, cap: h.dailyCap }) : t('bus.err.noKey'));
    } catch (e) {
      snack(busErrorText(e, t));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title={t('bus.title')} back>
      {stops.length ? (
        stops.map((s) => (
          <SectionBox key={s.id} style={{ marginBottom: 12 }}>
            <StopDepartures stop={s} live={live} max={6} onLongPress={() => remove(s.id, s.name)} />
          </SectionBox>
        ))
      ) : (
        <NText heading="p2" style={{ marginHorizontal: 28, marginBottom: 12 }}>
          {t('bus.empty')}
        </NText>
      )}
      {stops.length ? (
        <NText heading="p2" style={{ marginHorizontal: 28, fontSize: 13 }}>
          {t('bus.removeHint')}
        </NText>
      ) : null}

      <NList header={t('bus.add')}>
        <NItem>
          <View style={{ gap: 10, paddingVertical: 4 }}>
            <TextField label={t('bus.searchLabel')} icon="magnify" value={q} onChangeText={setQ} returnKeyType="search" onSubmitEditing={() => q.trim() && run('search', () => searchStops(q.trim()))} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button style={{ flex: 1 }} onPress={() => q.trim() && run('search', () => searchStops(q.trim()))} disabled={!q.trim() || busy !== null} label={t('bus.search')} loading={busy === 'search'} />
              <Button style={{ flex: 1 }} variant="tonal" icon="map-marker" onPress={near} disabled={busy !== null} label={t('bus.near')} loading={busy === 'near'} />
            </View>
          </View>
        </NItem>
        {results?.length === 0 ? (
          <NItem>
            <NText heading="p2">{t('bus.noResult')}</NText>
          </NItem>
        ) : null}
        {(results ?? []).map((s) => (
          <NItem key={s.id} onPress={() => add(s)} leading={<Icon name={s.type === 'bus' ? 'bus' : 'map-marker'} size={22} color={c.onSurface} />} trailing={<Icon name="plus" size={22} color={c.primary} />}>
            <NText heading="h4" numberOfLines={1}>
              {s.name}
            </NText>
            <NText heading="p2" style={{ fontSize: 13 }} numberOfLines={1}>
              {[s.town, s.type].filter(Boolean).join(' · ')}
            </NText>
          </NItem>
        ))}
      </NList>

      <NList header={t('bus.server')} footer={t('bus.serverHint')}>
        <NItem>
          <View style={{ gap: 10, paddingVertical: 4 }}>
            <TextField label={t('bus.url')} icon="link-variant" value={relay} onChangeText={(v) => set({ busRelayUrl: v })} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            <TextField label={t('bus.token')} icon="key-outline" value={token} onChangeText={(v) => set({ busToken: v })} autoCapitalize="none" autoCorrect={false} secureTextEntry />
            <Button variant="tonal" onPress={test} disabled={busy !== null} label={t('bus.test')} loading={busy === 'test'} />
          </View>
        </NItem>
      </NList>
    </Screen>
  );
}
