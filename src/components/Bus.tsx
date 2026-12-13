import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { NItem, NText, SectionBox, SectionTitle } from '@/components/ui/List';
import { Icon } from '@/components/m3';
import { useNow } from '@/hooks/useNow';
import { LocationError } from '@/lib/location';
import { useI18n, type TKey } from '@/i18n';
import { BusError, departureTime, useDepartures, useLiveScreen, type Departure } from '@/lib/bus';
import { fmtTime } from '@/lib/dates';
import { useSettings, type BusStop } from '@/store/settings';
import { useTheme } from '@/theme';

export function LineChip({ d }: { d: Departure }) {
  const { c } = useTheme();
  return (
    <View style={{ minWidth: 44, paddingHorizontal: 8, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: d.color ?? c.primary }}>
      <NText heading="b" color={d.textColor ?? '#FFFFFF'} style={{ fontSize: 15 }} numberOfLines={1}>
        {d.line}
      </NText>
    </View>
  );
}

function Wait({ d, now }: { d: Departure; now: number }) {
  const { t, locale } = useI18n();
  const at = departureTime(d);
  const min = Math.floor((at - now) / 60000);
  const late = d.status && !['onTime', 'early'].includes(d.status);
  const color = late ? '#C2410C' : '#159C5E';
  if (d.atStop || min <= 0) return <NText heading="b" color={color}>{t('bus.now')}</NText>;
  if (min >= 60) return <NText heading="b">{fmtTime(locale, at)}</NText>;
  return (
    <NText heading="b" color={color} style={{ fontSize: 17 }}>
      {t('bus.min', { n: min })}
    </NText>
  );
}

export function busErrorText(e: unknown, t: (k: TKey) => string) {
  if (e instanceof LocationError) return e.message;
  return t(e instanceof BusError ? (`bus.err.${e.code}` as TKey) : 'bus.err.server');
}

/** Next departures of one stop (polls only while `live`). */
export function StopDepartures({ stop, live, max = 4, onLongPress }: { stop: BusStop; live: boolean; max?: number; onLongPress?: () => void }) {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const now = useNow(15_000);
  const q = useDepartures(stop.id, live);
  const list = (q.data?.departures ?? []).filter((d) => departureTime(d) > now - 60_000).slice(0, max);
  return (
    <View>
      <NItem onLongPress={onLongPress} leading={<Icon name="bus" size={22} color={c.onSurface} />} trailing={q.isFetching ? <ActivityIndicator size="small" /> : null}>
        <NText heading="h4" numberOfLines={1}>
          {stop.name}
        </NText>
        <NText heading="p2" style={{ fontSize: 13 }} numberOfLines={1}>
          {[stop.town, q.data ? t('bus.updated', { time: fmtTime(locale, Date.parse(q.data.fetchedAt)) }) : null].filter(Boolean).join(' · ')}
        </NText>
      </NItem>
      {q.isError && !q.data ? (
        <NItem>
          <NText heading="p2">{busErrorText(q.error, t)}</NText>
        </NItem>
      ) : q.data && !list.length ? (
        <NItem>
          <NText heading="p2">{t('bus.none')}</NText>
        </NItem>
      ) : (
        list.map((d, i) => (
          <NItem key={`${d.line}-${d.expected ?? d.aimed}-${i}`} leading={<LineChip d={d} />} trailing={<Wait d={d} now={now} />}>
            <NText heading="h4" numberOfLines={1} style={{ fontSize: 16 }}>
              {d.destination || d.direction}
            </NText>
          </NItem>
        ))
      )}
    </View>
  );
}

/** "Prochains bus" on the home screen: only when stops are saved. */
export function HomeBus() {
  const { t } = useI18n();
  const { c } = useTheme();
  const stops = useSettings((s) => s.busStops);
  const live = useLiveScreen();
  if (!stops.length) return null;
  return (
    <>
      <SectionTitle title={t('bus.next')} icon={<Icon name="bus" size={22} color={c.onSurface} />} onPress={() => router.push('/bus')} />
      {stops.slice(0, 2).map((s) => (
        <SectionBox key={s.id} style={{ marginBottom: 10 }}>
          <StopDepartures stop={s} live={live} max={3} />
        </SectionBox>
      ))}
    </>
  );
}
