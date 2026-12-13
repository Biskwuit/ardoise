import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Avatar, firstName } from '@/components/Avatar';
import { avatarOf } from '@/lib/avatar';
import { HomeworkRow } from '@/components/Homework';
import { DayLessonRow, openLesson, TimeSeparator } from '@/components/Lesson';
import { useSubjectColors } from '@/components/Subject';
import { NItem, NList, NText, SectionBox, SectionTitle } from '@/components/ui/List';
import { Icon, IconButton, Screen } from '@/components/m3';
import { useNow } from '@/hooks/useNow';
import { HomeBus } from '@/components/Bus';
import { FriendRequestsBanner } from '@/components/Friends';
import { useI18n } from '@/i18n';
import { markSeen } from '@/lib/background';
import { withPriority } from '@/lib/dayLayout';
import { addDays, DAY, fmt, fmtTime, sameDay, startOfDay, startOfWeek } from '@/lib/dates';
import { scheduleSummary } from '@/lib/notifications';
import { useGrades, useHomeLinks, useHomework, useInstanceInfo, useMenus, useTimetable } from '@/pronote/queries';
import type { HomeworkItem, LessonItem } from '@/pronote/types';
import { useActiveAccount } from '@/store/accounts';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

const longDay = (locale: string, d: number | Date) => fmt(locale, d, { weekday: 'long', day: 'numeric', month: 'long' });

/** Big card in the subject color: times on the left, subject/teacher/room on the right. */
function NextCourse({ l, now }: { l: LessonItem; now: number }) {
  const { t, locale } = useI18n();
  const s = useSubjectColors(l.subject?.name ?? l.title, l.color);
  const current = l.start <= now;
  const mins = Math.max(0, Math.round(((current ? l.end : l.start) - now) / 60000));
  const when = current
    ? `${t('home.inProgress')} · ${t('home.endsIn', { n: mins })}`
    : mins < 600
      ? t('home.inMinutes', { n: mins })
      : longDay(locale, l.start);
  return (
    <Pressable onPress={() => openLesson(l)} style={({ pressed }) => ({ marginHorizontal: 16, marginTop: 8, borderRadius: 14, overflow: 'hidden', flexDirection: 'row', minHeight: 84, backgroundColor: s.color, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ padding: 14, gap: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff33', borderRightWidth: 1, borderRightColor: '#ffffff33' }}>
        <NText heading="h4" style={{ fontSize: 17 }} color="#FFFFFF">
          {fmtTime(locale, l.start)}
        </NText>
        <NText heading="p" style={{ fontSize: 15, fontFamily: 'Fixel-Medium' }} color="#ffffff99">
          {fmtTime(locale, l.end)}
        </NText>
      </View>
      <View style={{ flex: 1, padding: 14, gap: 3, justifyContent: 'center' }}>
        <NText heading="h4" style={{ fontSize: 17 }} color="#FFFFFF" numberOfLines={1}>
          {l.subject ? s.name : l.title}
        </NText>
        <NText heading="p" style={{ fontSize: 15, fontFamily: 'Fixel-Medium' }} color="#ffffff99" numberOfLines={1}>
          {when}
        </NText>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 2 }}>
          {l.teachers.length ? (
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexShrink: 1 }}>
              <Icon name="account-outline" size={16} color="#FFFFFF" />
              <NText heading="p" style={{ fontSize: 15, fontFamily: 'Fixel-Medium', flexShrink: 1 }} color="#FFFFFF" numberOfLines={1}>
                {l.teachers.join(', ')}
              </NText>
            </View>
          ) : null}
          {l.rooms.length ? (
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexShrink: 1 }}>
              <Icon name="map-marker-outline" size={16} color="#FFFFFF" />
              <NText heading="p" style={{ fontSize: 15, fontFamily: 'Fixel-Medium', flexShrink: 1 }} color="#FFFFFF" numberOfLines={1}>
                {l.rooms.join(', ')}
              </NText>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function DayPill({ label }: { label: string }) {
  const { c, dark } = useTheme();
  const fg = dark ? c.onSurface : c.primary;
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 6, borderTopRightRadius: 16, borderBottomRightRadius: 16, backgroundColor: withAlpha(fg, 0.13), marginTop: 5 }}>
      <NText heading="b" style={{ fontSize: 15 }} color={fg}>
        {label}
      </NText>
    </View>
  );
}

function Loading({ label }: { label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, marginVertical: 14 }}>
      <ActivityIndicator color={c.primary} />
      <NText style={{ fontSize: 15, opacity: 0.5 }}>{label}</NText>
    </View>
  );
}

export default function Home() {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const account = useActiveAccount();
  const showCanceled = useSettings((s) => s.showCanceledClasses);
  const now = useNow();
  const today = startOfDay(now);
  const weekStart = startOfWeek(today);
  const tt = useTimetable(weekStart);
  const nextTT = useTimetable(addDays(weekStart, 7));
  const hw = useHomework(today, addDays(today, 8));
  const grades = useGrades();
  const info = useInstanceInfo();
  const menus = useMenus(today);
  const links = useHomeLinks();

  useEffect(() => {
    if (!account) return;
    markSeen(account.id, { grades: grades.data?.grades, homework: hw.data }).catch(() => {});
  }, [account, grades.data, hw.data]);
  useEffect(() => {
    if (hw.data) scheduleSummary(hw.data).catch(() => {});
  }, [hw.data]);

  // Today's classes, or the next school day's once today is over.
  const day = useMemo(() => {
    const all = [...(tt.data ?? []), ...(nextTT.data ?? [])].filter((l) => showCanceled || !l.canceled);
    const todays = all.filter((l) => sameDay(l.start, today));
    if (todays.some((l) => l.end > now && !l.canceled)) return { date: today, lessons: todays, tomorrow: false };
    const next = all.find((l) => l.start > now && !l.canceled && !sameDay(l.start, today));
    if (!next) return { date: today, lessons: todays, tomorrow: false };
    return { date: startOfDay(next.start), lessons: all.filter((l) => sameDay(l.start, next.start)), tomorrow: true };
  }, [tt.data, nextTT.data, showCanceled, today, now]);
  // a day-long outing replaces the classes it overlaps (as in PRONOTE)
  const shown = withPriority(day.lessons);
  const active = shown.filter((l) => !l.canceled);
  const next = active.find((l) => l.start <= now && l.end > now) ?? active.find((l) => l.start > now);

  const hwDays = useMemo(() => {
    const m = new Map<number, HomeworkItem[]>();
    for (const h of hw.data ?? []) {
      if (h.deadline < today.getTime()) continue;
      const k = startOfDay(h.deadline).getTime();
      m.set(k, [...(m.get(k) ?? []), h]);
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [hw.data, today]);

  const holiday = info.data?.holidays.find((h) => h.end >= now);
  const lunch = menus.data?.find((m) => sameDay(m.date, today))?.lunch;
  const wallets = links.data?.wallets ?? [];

  const onRefresh = () => {
    tt.refetch();
    nextTT.refetch();
    hw.refetch();
    grades.refetch();
    menus.refetch();
  };

  return (
    <Screen
      inTabs
      title={t(new Date(now).getHours() >= 18 ? 'home.helloEvening' : 'home.hello', { name: firstName(account?.displayName) })}
      subtitle={[account?.className, account?.school].filter(Boolean).join(' · ') || undefined}
      onRefresh={onRefresh}
      refreshing={tt.isRefetching || hw.isRefetching}
      stale={tt.isError && !!tt.data}
      actions={
        <View style={{ paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <IconButton icon="shimmer" accessibilityLabel={t('ai.title')} onPress={() => router.push('/assistant')} />
          <Avatar url={avatarOf(account)} name={account?.displayName ?? '?'} size={38} onPress={() => router.push('/more')} />
        </View>
      }>
      {next ? <NextCourse l={next} now={now} /> : null}
      {account?.needsRelogin ? (
        <NList>
          <NItem onPress={() => router.push('/(auth)/method')} chevron leading={<Icon name="account-lock-outline" size={24} color={c.error} />}>
            <NText heading="h4">{t('auth.error.relogin')}</NText>
            <NText heading="p2" style={{ fontSize: 13 }}>
              {t('auth.reloginWhy')}
            </NText>
          </NItem>
        </NList>
      ) : null}
      <FriendRequestsBanner />
      <HomeBus />


      <SectionTitle
        title={day.tomorrow ? t('home.yourTomorrow') : t('home.yourDay')}
        subtitle={longDay(locale, day.date)}
        icon={<Icon name="calendar-blank" size={22} color={c.onSurface} />}
        onPress={() => router.navigate('/timetable')}
      />
      <SectionBox style={{ paddingVertical: 6 }}>
        {tt.isLoading && !tt.data ? (
          <Loading label={t('common.loading')} />
        ) : shown.length ? (
          shown.map((l, i) => {
            const prev = shown[i - 1];
            return (
              <View key={l.id}>
                {prev && l.start - prev.end > 30 * 60000 ? (
                  <View style={{ marginHorizontal: 12, marginVertical: 2 }}>
                    <TimeSeparator from={prev.end} to={l.start} />
                  </View>
                ) : null}
                <DayLessonRow l={l} past={l.end <= now} />
              </View>
            );
          })
        ) : (
          <NText style={{ fontSize: 15, opacity: 0.5, textAlign: 'center', marginVertical: 14 }}>{t('home.noClassesToday')}</NText>
        )}
      </SectionBox>

      <SectionTitle title={t('home.todo')} subtitle={t('home.todoSub')} icon={<Icon name="book-open-variant" size={22} color={c.onSurface} />} onPress={() => router.navigate('/homework')} />
      <SectionBox style={{ paddingVertical: 8 }}>
        {hw.isLoading && !hw.data ? (
          <Loading label={t('common.loading')} />
        ) : hwDays.length ? (
          hwDays.map(([d, items]) => (
            <View key={d} style={{ marginTop: 5 }}>
              <DayPill label={t('home.for', { date: longDay(locale, d) })} />
              <View style={{ paddingTop: 5 }}>
                {items.map((h) => (
                  <HomeworkRow key={h.id} hw={h} />
                ))}
              </View>
            </View>
          ))
        ) : (
          <NText style={{ fontSize: 15, opacity: 0.5, textAlign: 'center', marginVertical: 14 }}>{t('home.noTodo')}</NText>
        )}
      </SectionBox>

      {lunch?.main?.length || holiday || wallets.length ? (
        <NList style={{ marginTop: 24 }}>
          {lunch?.main?.length ? (
            <NItem leading={<Icon name="silverware-fork-knife" size={22} color={c.onSurface} />} onPress={() => router.push('/menu')}>
              <NText heading="subtitle1">{t('home.menuToday')}</NText>
              <NText heading="h4" numberOfLines={2}>
                {lunch.main.map((f) => f.name).join(', ')}
              </NText>
            </NItem>
          ) : null}
          {holiday ? (
            <NItem leading={<Icon name="palm-tree" size={22} color={c.onSurface} />}>
              <NText heading="subtitle1">{t('home.holidays')}</NText>
              <NText heading="h4">{holiday.start <= now ? t('home.holidaysNow') : `${holiday.name} · ${t('home.holidaysIn', { n: Math.ceil((holiday.start - now) / DAY) })}`}</NText>
            </NItem>
          ) : null}
          {wallets.map((w) => (
            <NItem key={w.name} leading={<Icon name="wallet-outline" size={22} color={c.onSurface} />}>
              <NText heading="subtitle1">{t('home.wallet')}</NText>
              <NText heading="h4">{new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(w.balance)}</NText>
            </NItem>
          ))}
        </NList>
      ) : null}
    </Screen>
  );
}
