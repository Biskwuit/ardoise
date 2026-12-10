import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { LessonCard, TimeSeparator } from '@/components/Lesson';
import { NText } from '@/components/ui/List';
import { EmptyState, IconButton, Screen } from '@/components/m3';
import { useNow } from '@/hooks/useNow';
import { useI18n } from '@/i18n';
import { addDays, fmt, fmtDay, sameDay, startOfDay } from '@/lib/dates';
import { fromTt, useFriendsAccount } from '@/lib/friends';
import { useActiveAccount } from '@/store/accounts';
import { withAlpha } from '@/theme/colors';

const BLUE = '#0065A8';

/** A friend's shared timetable (this week and next), day by day. Read-only. */
export default function FriendTimetable() {
  const { pk } = useLocalSearchParams<{ pk: string }>();
  const { t, locale } = useI18n();
  const now = useNow(60_000);
  const account = useActiveAccount();
  const fa = useFriendsAccount(account?.id);
  const friend = fa.friends.find((f) => f.pk === pk);
  const snap = pk ? fa.snaps[pk] : undefined;
  const lessons = useMemo(() => (snap?.tt ?? []).map(fromTt), [snap?.tt]);

  // school days present in the shared data
  const days = useMemo(() => {
    const out: Date[] = [];
    for (const l of lessons) {
      const d = startOfDay(l.start);
      if (!out.some((x) => sameDay(x, d))) out.push(d);
    }
    return out.sort((a, b) => a.getTime() - b.getTime());
  }, [lessons]);

  const [index, setIndex] = useState<number | null>(null);
  // default: today, or the next day with classes
  const auto = Math.max(
    0,
    days.findIndex((d) => d.getTime() >= startOfDay(now).getTime()),
  );
  const i = Math.min(index ?? auto, Math.max(0, days.length - 1));
  const day = days[i];
  const dayLessons = day ? lessons.filter((l) => sameDay(l.start, day)) : [];
  const name = snap?.name || friend?.name || '';
  const rel = day && sameDay(day, now) ? t('common.today') : day && sameDay(day, addDays(startOfDay(now), 1)) ? t('common.tomorrow') : null;

  return (
    <Screen
      back
      title={`${snap?.emoji ?? ''} ${name}`.trim()}
      subtitle={snap?.updated ? t('friends.ttUpdated', { time: fmt(locale, snap.updated, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) }) : undefined}
      actions={
        days.length ? (
          <>
            <IconButton icon="chevron-left" disabled={i <= 0} onPress={() => setIndex(i - 1)} />
            <IconButton icon="chevron-right" disabled={i >= days.length - 1} onPress={() => setIndex(i + 1)} />
          </>
        ) : null
      }>
      {!snap?.tt ? (
        <EmptyState icon="calendar-blank" title={t('friends.ttNotShared', { name })} />
      ) : !day ? (
        <EmptyState icon="sofa-outline" title={t('tt.empty')} />
      ) : (
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, marginBottom: 12 }}>
            <NText heading="h2" style={{ flex: 1, textTransform: 'capitalize' }} numberOfLines={1}>
              {fmtDay(locale, day)}
            </NText>
            {rel ? (
              <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100, backgroundColor: withAlpha(BLUE, 0.14) }}>
                <NText heading="b" color={BLUE} style={{ fontSize: 14 }}>
                  {rel}
                </NText>
              </View>
            ) : null}
          </View>
          {dayLessons.map((l, k) => {
            const prev = dayLessons[k - 1];
            const gap = prev ? Math.round((l.start - prev.end) / 60000) : 0;
            return (
              <View key={l.id}>
                {gap > 30 ? <TimeSeparator from={prev.end} to={l.start} inset={78} /> : null}
                <LessonCard l={l} past={l.end <= now} readOnly />
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
