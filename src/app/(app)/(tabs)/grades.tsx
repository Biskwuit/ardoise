import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { LineChart } from '@/components/Chart';
import { useGradeLabel } from '@/components/Grade';
import { PeriodPicker } from '@/components/PeriodPicker';
import { isStale, QueryView } from '@/components/QueryView';
import { useSubjectColors } from '@/components/Subject';
import { ListHeader, NItem, NList, NText } from '@/components/ui/List';
import { EmptyState, Icon, IconButton, Screen } from '@/components/m3';
import { useI18n } from '@/i18n';
import { useActiveAccount } from '@/store/accounts';
import { ranking, useFriendsAccount } from '@/lib/friends';
import { fmt } from '@/lib/dates';
import { averageHistory, computeAverages, formatNum, isNumeric, on20 } from '@/lib/grades';
import { TabLocation } from '@/pronote/api';
import { useGrades } from '@/pronote/queries';
import type { GradeItem, GradesData, GradeVal, SubjectAverage } from '@/pronote/types';
import { useTheme } from '@/theme';

const v20 = (v?: GradeVal, outOf?: GradeVal) => (v && isNumeric(v) ? (v.points / (outOf?.points || 20)) * 20 : undefined);
const mean = (xs: (number | undefined)[]) => {
  const n = xs.filter((x): x is number => x !== undefined);
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : undefined;
};
const longDate = (locale: string, d: number) => fmt(locale, d, { day: 'numeric', month: 'long', year: 'numeric' });

/** "14,33 /20" for numbers, the PRONOTE label (Abs., Disp., …) otherwise. */
function Value({ g, size = 17, color }: { g: GradeItem; size?: number; color?: string }) {
  const { locale } = useI18n();
  const label = useGradeLabel();
  const n = on20(g.value, g.outOf);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <NText heading="h4" style={{ fontSize: size }} color={color}>
        {n !== undefined ? formatNum(isNumeric(g.outOf) && g.outOf.points !== 20 ? g.value.points : n, locale) : label(g.value)}
      </NText>
      {n !== undefined ? (
        <NText heading="p" style={{ fontSize: size - 2, fontFamily: 'Fixel-Medium', opacity: 0.5 }} color={color}>
          /{isNumeric(g.outOf) ? g.outOf.points : 20}
        </NText>
      ) : null}
    </View>
  );
}

function AverageCard({ data, avg, cls }: { data: GradesData; avg?: number; cls?: number }) {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const history = useMemo(() => averageHistory(data.grades).map((h) => ({ x: h.date, y: h.value })), [data.grades]);
  const [scrub, setScrub] = useState<number | null>(null);
  const point = scrub !== null ? history[scrub] : undefined;
  const prev = scrub !== null && scrub > 0 ? history[scrub - 1] : undefined;
  const delta = point && prev ? point.y - prev.y : undefined;
  const shown = point ? point.y : avg;
  return (
    <View style={{ marginHorizontal: 15, marginTop: 6, borderRadius: 12, backgroundColor: c.surfaceContainerLow, overflow: 'hidden' }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 1 }}>
          <NText style={{ fontFamily: 'Fixel-Medium', opacity: 0.5 }}>{point ? t('grades.avgOn') : t('grades.overall')}</NText>
          {history.length ? (
            <NText style={{ fontFamily: 'Fixel-Medium', color: c.primary }}>
              {fmt(locale, (point ?? history[history.length - 1]).x, { day: 'numeric', month: point ? 'long' : 'short' })}
            </NText>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
          <NText heading="h2" style={{ fontSize: 26, lineHeight: 32 }}>
            {formatNum(shown, locale)}
          </NText>
          <NText heading="p2" style={{ fontSize: 16, fontFamily: 'Fixel-Medium', marginBottom: 3 }}>
            /20
          </NText>
          {delta !== undefined && Math.abs(delta) >= 0.005 ? (
            <NText heading="b" style={{ fontSize: 15, marginBottom: 4, marginLeft: 8, color: delta > 0 ? '#159C5E' : '#B42828' }}>
              {delta > 0 ? '▲' : '▼'} {formatNum(Math.abs(delta), locale)}
            </NText>
          ) : null}
        </View>
        {history.length > 1 && scrub === null ? (
          <NText heading="subtitle2" style={{ marginTop: 2 }}>
            {t('grades.dragHint')}
          </NText>
        ) : null}
      </View>
      {history.length > 1 ? (
        <View style={{ paddingHorizontal: 8, paddingBottom: 8 }}>
          <LineChart data={history} width={width - 46} color={c.primary} reference={cls} height={130} onScrub={setScrub} />
        </View>
      ) : null}
    </View>
  );
}

function LatestCard({ g }: { g: GradeItem }) {
  const { t, locale } = useI18n();
  const { c, dark } = useTheme();
  const s = useSubjectColors(g.subject.name);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/grade', params: { data: JSON.stringify(g) } })}
      style={({ pressed }) => ({ width: 200, borderRadius: 12, overflow: 'hidden', backgroundColor: c.surfaceContainerLow, borderWidth: 0.5, borderColor: dark ? '#444444' : '#d5d5d5', elevation: 3, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, paddingVertical: 5, backgroundColor: s.color }}>
        <NText heading="h4" style={{ fontSize: 22 }}>{s.emoji}</NText>
        <NText heading="h4" color="#FFFFFF" numberOfLines={1} style={{ flex: 1 }}>
          {s.name}
        </NText>
      </View>
      <View style={{ paddingHorizontal: 15, paddingTop: 12, paddingBottom: 40, gap: 4, flex: 1 }}>
        <NText heading="h4" numberOfLines={2}>
          {g.comment || t('grades.noDesc')}
        </NText>
        <NText heading="p2">{longDate(locale, g.date)}</NText>
      </View>
      <View style={{ position: 'absolute', bottom: 12, left: 15 }}>
        <Value g={g} />
      </View>
    </Pressable>
  );
}

function SubjectBlock({ s, avg, grades, period }: { s: SubjectAverage; avg?: number; grades: GradeItem[]; period?: string }) {
  const { t, locale } = useI18n();
  const sc = useSubjectColors(s.subject.name, s.color);
  return (
    <NList style={{ marginBottom: 14 }}>
      <NItem bg={sc.color} onPress={() => router.push({ pathname: '/subject/[id]', params: { id: s.subject.id, period: period ?? '' } })} leading={<NText heading="h4" style={{ fontSize: 22 }}>{sc.emoji}</NText>} trailing={
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <NText heading="h4" style={{ fontSize: 17 }} color="#FFFFFF">
            {formatNum(avg ?? v20(s.student, s.outOf), locale)}
          </NText>
          <NText heading="p" style={{ fontSize: 15, fontFamily: 'Fixel-Medium' }} color="#ffffff99">
            /20
          </NText>
        </View>
      } style={{ paddingVertical: 10 }}>
        <NText heading="h4" color="#FFFFFF" numberOfLines={1}>
          {sc.name}
        </NText>
      </NItem>
      {grades.map((g) => (
        <NItem
          key={g.id}
          onPress={() => router.push({ pathname: '/grade', params: { data: JSON.stringify(g) } })}
          leading={<NText heading="h2" style={{ fontSize: 22 }}>{sc.emoji}</NText>}
          trailing={
            <View style={{ alignItems: 'flex-end', gap: 3 }}>
              <Value g={g} />
              {g.coefficient !== 1 ? (
                <NText style={{ fontSize: 15, fontFamily: 'Fixel-Medium', opacity: 0.5 }}>{t('grades.coef', { n: g.coefficient })}</NText>
              ) : null}
            </View>
          }>
          <NText heading={g.comment ? 'h4' : 'p2'} numberOfLines={2}>
            {g.comment || t('grades.noDesc')}
          </NText>
          <NText heading="p2">{longDate(locale, g.date)}</NText>
        </NItem>
      ))}
    </NList>
  );
}

function AvgRow({ icon, title, sub, value }: { icon: 'account-outline' | 'account-group-outline' | 'arrow-down' | 'arrow-up'; title: string; sub?: string; value?: number }) {
  const { locale } = useI18n();
  const { c } = useTheme();
  return (
    <NItem
      leading={<Icon name={icon} size={24} color={c.onSurface} />}
      trailing={
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <NText heading="h2">{formatNum(value, locale)}</NText>
          <NText heading="p2" style={{ marginBottom: 2 }}>
            /20
          </NText>
        </View>
      }>
      <NText heading="h4">{title}</NText>
      {sub ? <NText heading="p2" style={{ fontSize: 14 }}>{sub}</NText> : null}
    </NItem>
  );
}

/** "2e sur 5 amis" chip linking to the friends ranking (only once friends are set up). */
function FriendsRank() {
  const { t } = useI18n();
  const account = useActiveAccount();
  const fa = useFriendsAccount(account?.id);
  if (!fa.enabled) return null;
  const ranked = ranking(fa).filter((r) => r.avg !== undefined);
  const me = ranked.findIndex((r) => r.me);
  if (ranked.length < 2 || me < 0) return null;
  const first = me === 0;
  return (
    <Pressable
      onPress={() => router.push('/friends')}
      style={{ alignSelf: 'flex-start', marginHorizontal: 16, marginTop: -8, marginBottom: 16, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100, backgroundColor: first ? '#E0A10033' : '#80808022' }}>
      <NText heading="b" color={first ? '#B07E00' : undefined} style={{ fontSize: 14 }}>
        {first ? t('friends.rankChipFirst', { n: ranked.length }) : t('friends.rankChip', { rank: me + 1, n: ranked.length })}
      </NText>
    </Pressable>
  );
}

export default function Grades() {
  const { t } = useI18n();
  const [period, setPeriod] = useState<string>();
  const q = useGrades(period);

  return (
    <Screen
      inTabs
      title={t('grades.title')}
      onRefresh={() => q.refetch()}
      refreshing={q.isRefetching}
      stale={isStale(q)}
      actions={
        <>
          <IconButton icon="trophy-outline" accessibilityLabel={t('friends.title')} onPress={() => router.push('/friends')} />
          <IconButton icon="shimmer" accessibilityLabel={t('ai.gradesHelp')} onPress={() => router.push({ pathname: '/assistant', params: { prompt: t('ai.s.gradesPrompt') } })} />
          <IconButton icon="calculator-variant-outline" accessibilityLabel={t('grades.simulator')} onPress={() => router.push({ pathname: '/simulator', params: { period: period ?? '' } })} />
        </>
      }
      header={
        <View style={{ marginBottom: 8 }}>
          <PeriodPicker tab={TabLocation.Grades} value={period} onChange={setPeriod} />
        </View>
      }>
      <QueryView q={q}>
        {(data) => {
          if (!data.grades.length && !data.subjects.length) return <EmptyState icon="chart-box-outline" title={t('grades.empty')} />;
          const computed = computeAverages(data.grades, data.subjects);
          const official = data.overall && isNumeric(data.overall) ? data.overall.points : undefined;
          const avg = official ?? computed.overall;
          const cls = data.classOverall && isNumeric(data.classOverall) ? data.classOverall.points : mean(data.subjects.map((s) => v20(s.classAverage, s.outOf)));
          const latest = [...data.grades].sort((a, b) => b.date - a.date).slice(0, 10);
          return (
            <View>
              <AverageCard data={data} avg={avg} cls={cls} />
              <FriendsRank />

              {latest.length ? (
                <View style={{ marginTop: 20 }}>
                  <ListHeader>{t('grades.latest')}</ListHeader>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 16, paddingTop: 2 }}>
                    {latest.map((g) => (
                      <LatestCard key={g.id} g={g} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <NList header={t('grades.averages')}>
                <AvgRow icon="account-outline" title={t('grades.studentAvg')} sub={official === undefined ? t('grades.studentAvgSub') : undefined} value={avg} />
                <AvgRow icon="account-group-outline" title={t('grades.classAvg')} sub={t('grades.classAvgSub')} value={cls} />
                <AvgRow icon="arrow-down" title={t('grades.minAvg')} value={mean(data.subjects.map((s) => v20(s.min, s.outOf)))} />
                <AvgRow icon="arrow-up" title={t('grades.maxAvg')} value={mean(data.subjects.map((s) => v20(s.max, s.outOf)))} />
              </NList>

              {data.subjects.map((s) => (
                <SubjectBlock key={s.subject.id} s={s} avg={computed.bySubject.get(s.subject.id)} grades={data.grades.filter((g) => g.subject.id === s.subject.id)} period={period} />
              ))}
            </View>
          );
        }}
      </QueryView>
    </Screen>
  );
}
