import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { openUrl } from '@/components/Attachments';
import { RangeBar } from '@/components/Chart';
import { useGradeLabel } from '@/components/Grade';
import { useSubjectColors } from '@/components/Subject';
import { NItem, NList, NText } from '@/components/ui/List';
import { Icon, Screen } from '@/components/m3';
import { useI18n } from '@/i18n';
import { fmt } from '@/lib/dates';
import { computeAverages, entriesFor, formatNum, isNumeric, on20, overallAverage, subjectAverage } from '@/lib/grades';
import { useGrades } from '@/pronote/queries';
import type { GradeItem, GradeVal } from '@/pronote/types';
import { useTheme } from '@/theme';

const GREEN = '#159C5E';
const RED = '#B42828';

function Delta({ value, suffix = '' }: { value?: number; suffix?: string }) {
  const { locale } = useI18n();
  if (value === undefined || !Number.isFinite(value)) return <NText heading="p2">—</NText>;
  if (Math.abs(value) < 0.005) return <NText heading="b" style={{ opacity: 0.6 }}>= 0{suffix}</NText>;
  return (
    <NText heading="b" color={value > 0 ? GREEN : RED}>
      {value > 0 ? '+' : '−'}
      {formatNum(Math.abs(value), locale)}
      {suffix}
    </NText>
  );
}

export default function GradeScreen() {
  const { data } = useLocalSearchParams<{ data: string }>();
  const g = useMemo(() => JSON.parse(data) as GradeItem, [data]);
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const s = useSubjectColors(g.subject.name);
  const label = useGradeLabel();
  const all = useGrades();

  const outOf = isNumeric(g.outOf) ? g.outOf.points : 20;
  const mine = on20(g.value, g.outOf);
  const scale = (v?: GradeVal) => (v && isNumeric(v) ? (v.points / (outOf || 20)) * 20 : undefined);
  const cls = scale(g.average);
  const max = scale(g.max);
  const min = scale(g.min);

  // What this grade changed: averages recomputed from the grades with it vs. without it.
  // Both sides are computed the same way (PRONOTE's official averages already include the grade,
  // so mixing them in would hide the change). "Now" shows the official values when PRONOTE gives them.
  const impact = useMemo(() => {
    const d = all.data;
    if (!d || !d.grades.some((x) => x.id === g.id)) return null;
    const avgs = (grades: GradeItem[]) => {
      const bySubject = new Map([...entriesFor(grades)].map(([id, e]) => [id, subjectAverage(e)] as const));
      return { bySubject, overall: overallAverage([...bySubject.values()]) };
    };
    const withIt = avgs(d.grades);
    const without = avgs(d.grades.filter((x) => x.id !== g.id));
    const sw = withIt.bySubject.get(g.subject.id);
    const so = without.bySubject.get(g.subject.id);
    const official = computeAverages(d.grades, d.subjects);
    const officialOverall = d.overall && isNumeric(d.overall) ? d.overall.points : undefined;
    return {
      subject: sw !== undefined ? sw - (so ?? sw) : undefined,
      subjectAvg: official.bySubject.get(g.subject.id) ?? sw,
      overall: withIt.overall !== undefined && without.overall !== undefined ? withIt.overall - without.overall : undefined,
      overallAvg: officialOverall ?? official.overall,
    };
  }, [all.data, g]);

  const row = (icon: Parameters<typeof Icon>[0]['name'], title: string, value: React.ReactNode, sub?: string) => (
    <NItem leading={<Icon name={icon} size={22} color={c.onSurface} />} trailing={value}>
      <NText heading="h4">{title}</NText>
      {sub ? <NText heading="p2" style={{ fontSize: 14 }}>{sub}</NText> : null}
    </NItem>
  );
  const v = (n?: number) => (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <NText heading="h4" style={{ fontSize: 17 }}>{formatNum(n, locale)}</NText>
      <NText heading="p2" style={{ fontSize: 15 }}>/20</NText>
    </View>
  );

  return (
    <Screen title={s.name} subtitle={fmt(locale, g.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} back>
      {/* Header card in the subject color */}
      <View style={{ marginHorizontal: 16, marginTop: 4, marginBottom: 20, borderRadius: 14, overflow: 'hidden', backgroundColor: s.color }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#00000018' }}>
          <NText style={{ fontSize: 22 }}>{s.emoji}</NText>
          <NText heading="h4" color="#FFFFFF" style={{ flex: 1 }} numberOfLines={1}>
            {s.name}
          </NText>
          {g.coefficient !== 1 ? (
            <NText heading="b" color="#ffffffcc" style={{ fontSize: 15 }}>
              {t('grades.coef', { n: g.coefficient })}
            </NText>
          ) : null}
        </View>
        <View style={{ padding: 16, gap: 4 }}>
          <NText heading="h4" color="#FFFFFF" numberOfLines={3}>
            {g.comment || t('grades.noDesc')}
          </NText>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
            <NText style={{ fontFamily: 'Fixel-SemiBold', fontSize: 40, lineHeight: 46 }} color="#FFFFFF">
              {isNumeric(g.value) ? formatNum(g.value.points, locale) : label(g.value)}
            </NText>
            {isNumeric(g.value) ? (
              <NText style={{ fontFamily: 'Fixel-Medium', fontSize: 20, marginBottom: 6 }} color="#ffffffaa">
                /{outOf}
              </NText>
            ) : null}
            {outOf !== 20 && mine !== undefined ? (
              <NText heading="b" color="#ffffffcc" style={{ marginLeft: 12, marginBottom: 8 }}>
                ({formatNum(mine, locale)}/20)
              </NText>
            ) : null}
          </View>
          {g.isBonus || g.isOptional ? (
            <NText heading="b" color="#ffffffcc" style={{ fontSize: 14 }}>
              {[g.isBonus && t('grades.bonus'), g.isOptional && t('grades.optional')].filter(Boolean).join(' · ')}
            </NText>
          ) : null}
        </View>
      </View>

      {impact ? (
        <NList header={t('grades.impact')}>
          {row('book-outline', t('grades.impactSubject'), <Delta value={impact.subject} />, impact.subjectAvg !== undefined ? t('grades.nowAt', { n: formatNum(impact.subjectAvg, locale) }) : undefined)}
          {row('school-outline', t('grades.impactOverall'), <Delta value={impact.overall} />, impact.overallAvg !== undefined ? t('grades.nowAt', { n: formatNum(impact.overallAvg, locale) }) : undefined)}
        </NList>
      ) : null}

      {cls !== undefined || max !== undefined || min !== undefined ? (
        <NList header={t('grades.classResults')}>
          {cls !== undefined ? row('account-group-outline', t('grades.classAvg'), v(cls)) : null}
          {max !== undefined ? row('arrow-up', t('grades.highest'), v(max)) : null}
          {min !== undefined ? row('arrow-down', t('grades.lowest'), v(min)) : null}
          {mine !== undefined && cls !== undefined ? row('scale-balance', t('grades.vsClass'), <Delta value={mine - cls} />) : null}
          <NItem>
            <View style={{ paddingVertical: 6 }}>
              <RangeBar width={width - 64} min={min} max={max} avg={cls} value={mine} />
            </View>
          </NItem>
        </NList>
      ) : null}

      {g.subjectFile || g.correctionFile ? (
        <NList header={t('common.attachments')}>
          {g.subjectFile ? (
            <NItem leading={<Icon name="file-document-outline" size={22} color={c.onSurface} />} onPress={() => openUrl(g.subjectFile!.url)} chevron>
              <NText heading="h4">{t('grades.subjectFile')}</NText>
              <NText heading="p2" numberOfLines={1}>{g.subjectFile.name}</NText>
            </NItem>
          ) : null}
          {g.correctionFile ? (
            <NItem leading={<Icon name="file-check-outline" size={22} color={c.onSurface} />} onPress={() => openUrl(g.correctionFile!.url)} chevron>
              <NText heading="h4">{t('grades.correction')}</NText>
              <NText heading="p2" numberOfLines={1}>{g.correctionFile.name}</NText>
            </NItem>
          ) : null}
        </NList>
      ) : null}

      <NList>
        <NItem leading={<Icon name="chart-line" size={22} color={c.onSurface} />} onPress={() => router.push({ pathname: '/subject/[id]', params: { id: g.subject.id } })} chevron>
          <NText heading="h4">{t('grades.seeSubject')}</NText>
        </NItem>
      </NList>
    </Screen>
  );
}
