import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { LineChart } from '@/components/Chart';
import { GradePill } from '@/components/Grade';
import { QueryView } from '@/components/QueryView';
import { SubjectAvatar, useSubjectColors } from '@/components/Subject';
import { Card, EmptyState, Screen, Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import { relativeDay } from '@/lib/dates';
import { computeAverages, formatNum, isNumeric, on20, subjectAverage } from '@/lib/grades';
import { useGrades } from '@/pronote/queries';
import { useTheme } from '@/theme';

export default function SubjectScreen() {
  const { id, period } = useLocalSearchParams<{ id: string; period?: string }>();
  const q = useGrades(period || undefined);
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const subj = q.data?.subjects.find((s) => s.subject.id === id);
  const grades = useMemo(() => q.data?.grades.filter((g) => g.subject.id === id) ?? [], [q.data, id]);
  const name = subj?.subject.name ?? grades[0]?.subject.name ?? '';
  const s = useSubjectColors(name, subj?.color);

  const history = useMemo(() => {
    const sorted = [...grades].sort((a, b) => a.date - b.date);
    const out: { x: number; y: number }[] = [];
    const acc: { v: number; coef: number; bonus?: boolean; optional?: boolean }[] = [];
    for (const g of sorted) {
      const v = on20(g.value, g.outOf);
      if (v === undefined) continue;
      acc.push({ v, coef: g.coefficient, bonus: g.isBonus, optional: g.isOptional });
      const a = subjectAverage(acc);
      if (a !== undefined) out.push({ x: g.date, y: a });
    }
    return out;
  }, [grades]);

  return (
    <Screen title={s.name} back onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <QueryView q={q}>
        {(data) => {
          const avg = computeAverages(data.grades, data.subjects).bySubject.get(id);
          const cls = subj?.classAverage && isNumeric(subj.classAverage) ? (subj.classAverage.points / (subj.outOf?.points || 20)) * 20 : undefined;
          return (
            <View style={{ gap: 12 }}>
              <Card color={s.container} radius={40} padding={20} style={{ marginHorizontal: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  <SubjectAvatar name={name} color={subj?.color} size={72} />
                  <View style={{ flex: 1 }}>
                    <Text variant="displaySmallEmph" color={s.onContainer}>
                      {formatNum(avg, locale)}
                    </Text>
                    <Text variant="bodyMedium" color={s.onContainer}>
                      {t('grades.class')} {formatNum(cls, locale)}
                    </Text>
                  </View>
                </View>
                {history.length > 1 ? (
                  <View style={{ marginTop: 12 }}>
                    <LineChart data={history} width={width - 72} color={s.main} reference={cls} height={130} />
                  </View>
                ) : null}
              </Card>
              {!grades.length ? <EmptyState title={t('grades.empty')} /> : null}
              <View style={{ paddingHorizontal: 16, gap: 8 }}>
                {grades.map((g) => (
                  <Card key={g.id} color={c.surfaceContainer} radius={24} padding={12} onPress={() => router.push({ pathname: '/grade', params: { data: JSON.stringify(g) } })}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleSmall" numberOfLines={2}>
                          {g.comment || relativeDay(t, locale, g.date)}
                        </Text>
                        <Text variant="labelSmall" color="onSurfaceVariant">
                          {g.comment ? `${relativeDay(t, locale, g.date)} · ` : ''}
                          {t('grades.coef', { n: g.coefficient })}
                          {g.average && isNumeric(g.average) ? ` · ⌀ ${formatNum(g.average.points, locale)}` : ''}
                        </Text>
                      </View>
                      <GradePill value={g.value} outOf={g.outOf} v20={on20(g.value, g.outOf)} />
                    </View>
                  </Card>
                ))}
              </View>
            </View>
          );
        }}
      </QueryView>
    </Screen>
  );
}
