import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Animated, PanResponder, ScrollView, useWindowDimensions, View } from 'react-native';

import { CANCEL_RED, LessonCard, openLesson, PAST_GREY, TimeSeparator } from '@/components/Lesson';
import { NText } from '@/components/ui/List';
import { isStale } from '@/components/QueryView';
import { useSubjectColors } from '@/components/Subject';
import { ButtonGroup, EmptyState, ErrorState, IconButton, LoadingIndicator, MorphPressable, Screen, Text } from '@/components/m3';
import { WhoPicker } from '@/components/Friends';
import { useI18n } from '@/i18n';
import { fromTt, useFriendsAccount, useTtWho } from '@/lib/friends';
import { useActiveAccount } from '@/store/accounts';
import { addDays, fmt, fmtDay, fmtShort, fmtTime, fmtWeekday, sameDay, startOfDay, startOfWeek } from '@/lib/dates';
import { useNow } from '@/hooks/useNow';
import { lanes, withPriority } from '@/lib/dayLayout';
import { useTimetable } from '@/pronote/queries';
import type { LessonItem } from '@/pronote/types';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

const BLUE = '#0065A8';

function WeekBlock({ l, top, left = 0, height, width, past, friend }: { l: LessonItem; top: number; left?: number; height: number; width: number; past: boolean; friend?: string }) {
  const base = useSubjectColors(l.subject?.name ?? l.title, l.color);
  const s = past ? { ...base, main: PAST_GREY, container: withAlpha(PAST_GREY, 0.18), onContainer: base.onContainer } : base;
  const { c } = useTheme();
  const { t } = useI18n();
  return (
    <MorphPressable
      onPress={() => openLesson(l, friend)}
      radius={10}
      pressedRadius={4}
      style={{
        position: 'absolute',
        top,
        left,
        height: height - 2,
        width: width - 3,
        padding: 4,
        backgroundColor: l.canceled ? c.surfaceContainerHighest : s.container,
        borderLeftWidth: 3,
        borderLeftColor: l.canceled ? CANCEL_RED : s.main,
      }}>
      {l.canceled ? (
        <>
          <Text variant="labelSmall" numberOfLines={2} style={{ fontWeight: '700', color: CANCEL_RED }}>
            {l.status || t('tt.canceled')}
          </Text>
          {height > 40 ? (
            <Text variant="labelSmall" numberOfLines={Math.max(1, Math.floor(height / 16) - 3)} color="onSurfaceVariant" style={{ textDecorationLine: 'line-through', opacity: 0.7 }}>
              {s.emoji} {l.subject ? s.name : l.title}
            </Text>
          ) : null}
        </>
      ) : (
        <>
          <Text variant="labelSmall" color={s.onContainer} numberOfLines={Math.max(1, Math.floor(height / 16) - 1)}>
            {s.emoji} {l.subject ? s.name : l.title}
          </Text>
          {height > 44 ? (
            <Text variant="labelSmall" color={s.onContainer} numberOfLines={1} style={{ opacity: 0.8 }}>
              {l.rooms.join(', ')}
            </Text>
          ) : null}
        </>
      )}
    </MorphPressable>
  );
}

function WeekGrid({ week, lessons, now, friend }: { week: Date; lessons: LessonItem[]; now: number; friend?: string }) {
  const { width } = useWindowDimensions();
  const { locale } = useI18n();
  const { c } = useTheme();
  const days = [0, 1, 2, 3, 4, 5].map((i) => addDays(week, i)).filter((d, i) => i < 5 || lessons.some((l) => sameDay(l.start, d)));
  const minutesOf = (t: number) => new Date(t).getHours() * 60 + new Date(t).getMinutes();
  const startMin = Math.min(8 * 60, ...lessons.map((l) => minutesOf(l.start)));
  const endMin = Math.max(17 * 60, ...lessons.map((l) => minutesOf(l.end)));
  const pxPerMin = 1.05;
  const colW = (width - 16 - 36) / days.length;
  const hours: number[] = [];
  for (let h = Math.ceil(startMin / 60); h * 60 <= endMin; h++) hours.push(h);
  return (
    <View style={{ paddingHorizontal: 8 }}>
      <View style={{ flexDirection: 'row', marginLeft: 36, marginBottom: 6 }}>
        {days.map((d) => (
          <View key={d.toISOString()} style={{ width: colW, alignItems: 'center' }}>
            <Text variant="labelSmall" color={sameDay(d, now) ? 'primary' : 'onSurfaceVariant'}>
              {fmtWeekday(locale, d).replace('.', '')} {d.getDate()}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', height: (endMin - startMin) * pxPerMin }}>
        <View style={{ width: 36 }}>
          {hours.map((h) => (
            <Text key={h} variant="labelSmall" color="onSurfaceVariant" style={{ position: 'absolute', top: (h * 60 - startMin) * pxPerMin - 7 }}>
              {h}h
            </Text>
          ))}
        </View>
        {hours.map((h) => (
          <View key={h} style={{ position: 'absolute', left: 36, right: 0, top: (h * 60 - startMin) * pxPerMin, height: 1, backgroundColor: c.outlineVariant, opacity: 0.5 }} />
        ))}
        {days.map((d) => {
          const rest = withPriority(lessons.filter((l) => sameDay(l.start, d)));
          const lane = lanes(rest);
          return (
            <View key={d.toISOString()} style={{ width: colW }}>
              {rest.map((l) => {
                const { lane: i, of } = lane.get(l.id) ?? { lane: 0, of: 1 };
                return (
                  <WeekBlock
                    key={l.id}
                    l={l}
                    friend={friend}
                    past={l.end <= now}
                    top={(minutesOf(l.start) - startMin) * pxPerMin}
                    left={(colW / of) * i}
                    height={((l.end - l.start) / 60000) * pxPerMin}
                    width={colW / of}
                  />
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Moves one school day: skips Sundays, and Saturdays unless that week has Saturday classes. */
function stepDay(d: Date, dir: 1 | -1, hasSaturday: boolean) {
  let x = addDays(d, dir);
  while (x.getDay() === 0 || (x.getDay() === 6 && !hasSaturday)) x = addDays(x, dir);
  return x;
}

function relLabel(t: (k: 'common.today' | 'common.tomorrow' | 'common.yesterday') => string, d: Date, now: number) {
  if (sameDay(d, now)) return t('common.today');
  if (sameDay(d, addDays(startOfDay(now), 1))) return t('common.tomorrow');
  if (sameDay(d, addDays(startOfDay(now), -1))) return t('common.yesterday');
  return null;
}

export default function Timetable() {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const showCanceled = useSettings((s) => s.showCanceledClasses);
  const now = useNow(60_000);
  const [day, setDay] = useState(() => {
    const d = startOfDay(Date.now());
    return d.getDay() === 0 ? addDays(d, 1) : d.getDay() === 6 ? addDays(d, 2) : d;
  });
  const [view, setView] = useState<'day' | 'week'>('day');
  // the "current" day: today, or the next school day once all of today's classes are over
  const [homeDay, setHomeDay] = useState(day);
  const [autoChecked, setAutoChecked] = useState(false);
  const week = startOfWeek(day);
  const q = useTimetable(week);
  // whose timetable: mine, or a friend's shared one (this week + next, from the last sync)
  const account = useActiveAccount();
  const fa = useFriendsAccount(account?.id);
  const who = useTtWho((st) => st.pk);
  const friendSnap = who && fa.enabled ? fa.snaps[who] : undefined;
  const friendName = who ? friendSnap?.name || fa.friends.find((f) => f.pk === who)?.name || '' : '';
  const friendLessons = useMemo(() => (friendSnap?.tt ?? []).map(fromTt), [friendSnap?.tt]);
  const viewingFriend = !!who && !!friendSnap?.tt;
  const lessons = useMemo(
    () => (viewingFriend ? friendLessons.filter((l) => sameDay(startOfWeek(l.start), week)) : (q.data ?? [])).filter((l) => showCanceled || !l.canceled),
    [viewingFriend, friendLessons, q.data, showCanceled, week],
  );
  const dayLessons = lessons.filter((l) => sameDay(l.start, day));
  // a day-long outing replaces the classes it overlaps (as in PRONOTE)
  const dayShown = withPriority(dayLessons);
  const hasSaturday = lessons.some((l) => new Date(l.start).getDay() === 6);
  const days = [0, 1, 2, 3, 4, 5].map((i) => addDays(week, i)).filter((d, i) => i < 5 || hasSaturday);

  // once the week's data is in: if today's classes are all over, open the next school day instead
  if (!autoChecked && q.data && sameDay(day, now)) {
    setAutoChecked(true);
    const today = (q.data ?? []).filter((l) => sameDay(l.start, day) && !l.canceled);
    if (today.length && today.every((l) => l.end <= now)) {
      const next = stepDay(day, 1, hasSaturday);
      setDay(next);
      setHomeDay(next);
    }
  }

  // swipe left/right to change day: the content follows the finger, then slides out and the next day slides in
  const [x] = useState(() => new Animated.Value(0));
  const { go, pan } = useMemo(() => {
    const go = (dir: 1 | -1) => {
      Haptics.selectionAsync().catch(() => {});
      Animated.timing(x, { toValue: -dir * width, duration: 140, useNativeDriver: true }).start(() => {
        setDay((d) => stepDay(d, dir, hasSaturday));
        x.setValue(dir * width * 0.5);
        Animated.spring(x, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 220 }).start();
      });
    };
    const back = () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
    const pan = PanResponder.create({
      // claim the gesture early (before Android's scroll/pull-to-refresh slop kicks in) as soon as it leans horizontal;
      // once granted, RN blocks the native ScrollView from stealing it
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 5 && Math.abs(g.dx) > Math.abs(g.dy),
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onShouldBlockNativeResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => x.setValue(g.dx),
      onPanResponderRelease: (_e, g) => {
        if (g.dx < -width * 0.12 || g.vx < -0.25) go(1);
        else if (g.dx > width * 0.12 || g.vx > 0.25) go(-1);
        else back();
      },
      onPanResponderTerminate: back,
    });
    return { go, pan };
  }, [x, width, hasSaturday]);

  const rel = relLabel(t, day, now);
  const isHome = sameDay(day, homeDay);
  const weekTitle = `${fmtShort(locale, week)} – ${fmtShort(locale, addDays(week, days.length - 1))}`;

  return (
    <Screen
      inTabs
      title={viewingFriend ? t('friends.viewing', { name: friendName }) : t('tt.title')}
      subtitle={view === 'week' ? `${weekTitle} · ${fmt(locale, week, { year: 'numeric' })}` : undefined}
      onRefresh={() => q.refetch()}
      refreshing={q.isRefetching}
      stale={isStale(q)}
      actions={
        <>
          <IconButton icon="chevron-left" onPress={() => (view === 'week' ? setDay(addDays(day, -7)) : go(-1))} />
          {!isHome ? <IconButton icon="calendar-today" onPress={() => setDay(homeDay)} /> : null}
          <IconButton icon="chevron-right" onPress={() => (view === 'week' ? setDay(addDays(day, 7)) : go(1))} />
        </>
      }
      header={
        <View style={{ paddingHorizontal: 16, gap: 12, marginBottom: 8 }}>
          <WhoPicker color={BLUE} />
          <ButtonGroup
            value={view}
            onChange={setView}
            options={[
              { value: 'day', label: t('tt.dayView'), icon: 'view-agenda-outline' },
              { value: 'week', label: t('tt.weekView'), icon: 'calendar-week' },
            ]}
          />
          {view === 'day' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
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
          ) : null}
        </View>
      }>
      {viewingFriend && !lessons.length ? (
        <EmptyState icon="calendar-blank" title={t('friends.ttNoWeek', { name: friendName })} />
      ) : !viewingFriend && !q.data && q.isLoading ? (
        <View style={{ alignItems: 'center', padding: 48 }}>
          <LoadingIndicator size={56} contained />
        </View>
      ) : !viewingFriend && !q.data && q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : view === 'week' ? (
        <ScrollView horizontal={false}>
          <WeekGrid week={week} lessons={lessons} now={now} friend={viewingFriend ? friendName : undefined} />
        </ScrollView>
      ) : (
        <Animated.View {...pan.panHandlers} style={{ minHeight: 420, transform: [{ translateX: x }] }}>
          {dayLessons.length === 0 ? (
            <EmptyState icon="sofa-outline" title={t('tt.empty')} />
          ) : (
            <View>
              {dayShown.map((l, i) => {
                const prev = dayShown[i - 1];
                const gap = prev ? Math.round((l.start - prev.end) / 60000) : 0;
                return (
                  <View key={l.id}>
                    {gap > 30 ? <TimeSeparator from={prev.end} to={l.start} inset={78} /> : null}
                    <LessonCard l={l} past={l.end <= now} friend={viewingFriend ? friendName : undefined} />
                  </View>
                );
              })}
              <NText heading="p2" style={{ textAlign: 'center', marginTop: 4, fontSize: 15, color: c.onSurfaceVariant }}>
                {fmtTime(locale, Math.min(...dayLessons.map((l) => l.start)))} → {fmtTime(locale, Math.max(...dayLessons.map((l) => l.end)))}
              </NText>
            </View>
          )}
        </Animated.View>
      )}
    </Screen>
  );
}
