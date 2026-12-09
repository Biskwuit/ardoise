import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { QueryView } from '@/components/QueryView';
import { SubjectAvatar, useSubjectColors } from '@/components/Subject';
import { useGradeTone } from '@/components/Grade';
import { Button, Card, Chip, ChipRow, EmptyState, FAB, IconButton, Screen, SectionHeader, Sheet, Text, TextField } from '@/components/m3';
import { useI18n } from '@/i18n';
import { computeAverages, entriesFor, formatNum, neededGrade } from '@/lib/grades';
import { useSubject } from '@/lib/subjects';
import { uuid } from '@/lib/uuid';
import { useGrades } from '@/pronote/queries';
import type { SubjectAverage } from '@/pronote/types';
import { useAccounts } from '@/store/accounts';
import { SimGrade, useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

const num = (s: string) => parseFloat(s.replace(',', '.'));

function SubjectPickChip({ s, selected, onPress }: { s: SubjectAverage; selected: boolean; onPress: () => void }) {
  const info = useSubject(s.subject.name, s.color);
  return <Chip label={`${info.emoji} ${info.name}`} selected={selected} onPress={onPress} />;
}

function Delta({ before, after }: { before?: number; after?: number }) {
  const { locale } = useI18n();
  const { c } = useTheme();
  if (before === undefined || after === undefined) return null;
  const d = after - before;
  if (Math.abs(d) < 0.005) return null;
  return (
    <Text variant="labelLarge" color={d > 0 ? c.success : c.error}>
      {d > 0 ? '▲' : '▼'} {formatNum(Math.abs(d), locale)}
    </Text>
  );
}

function SimRow({ g, onDelete }: { g: SimGrade; onDelete: () => void }) {
  const s = useSubjectColors(g.subjectName);
  const { c } = useTheme();
  const { t, locale } = useI18n();
  return (
    <View>
      <Card color={c.surfaceContainer} radius={24} padding={12}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <SubjectAvatar name={g.subjectName} size={40} />
          <View style={{ flex: 1 }}>
            <Text variant="titleSmall">{s.name}</Text>
            <Text variant="bodySmall" color="onSurfaceVariant">
              {formatNum(g.value, locale)}/{g.outOf} · {t('grades.coef', { n: g.coefficient })}
            </Text>
          </View>
          <IconButton icon="close" onPress={onDelete} />
        </View>
      </Card>
    </View>
  );
}

export default function Simulator() {
  const { period } = useLocalSearchParams<{ period?: string }>();
  const q = useGrades(period || undefined);
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const accountId = useAccounts((s) => s.activeId);
  const key = `${accountId}:${period || 'default'}`;
  const stored = useSettings((s) => s.simulations[key]);
  const sims = useMemo(() => stored ?? [], [stored]);
  const setSim = useSettings((s) => s.setSim);

  const [open, setOpen] = useState(false);
  const [subjectId, setSubjectId] = useState<string>();
  const [value, setValue] = useState('');
  const [outOf, setOutOf] = useState('20');
  const [coef, setCoef] = useState('1');
  const [target, setTarget] = useState('12');
  const [targetSubject, setTargetSubject] = useState<string>();

  const before = useMemo(() => (q.data ? computeAverages(q.data.grades, q.data.subjects) : undefined), [q.data]);
  const after = useMemo(() => (q.data ? computeAverages(q.data.grades, q.data.subjects, sims) : undefined), [q.data, sims]);
  const tone = useGradeTone(after?.overall);

  const add = () => {
    const subj = q.data?.subjects.find((s) => s.subject.id === subjectId);
    const v = num(value);
    const o = num(outOf);
    const k = num(coef);
    if (!subj || Number.isNaN(v) || Number.isNaN(o) || !o || Number.isNaN(k) || v < 0 || v > o) return;
    setSim(key, [...sims, { id: uuid(), subjectId: subj.subject.id, subjectName: subj.subject.name, value: v, outOf: o, coefficient: k }]);
    setValue('');
    setOpen(false);
  };

  const needed = useMemo(() => {
    if (!q.data || !targetSubject) return undefined;
    const entries = entriesFor(q.data.grades, sims).get(targetSubject) ?? [];
    return neededGrade(entries, num(target), num(coef) || 1);
  }, [q.data, sims, targetSubject, target, coef]);

  return (
    <Screen
      title={t('grades.simTitle')}
      subtitle={t('grades.simBody')}
      back
      actions={sims.length ? <IconButton icon="restore" onPress={() => setSim(key, [])} accessibilityLabel={t('common.reset')} /> : null}
      fab={<FAB icon="plus" label={t('grades.simAdd')} onPress={() => setOpen(true)} />}>
      <QueryView q={q}>
        {(data) => (
          <View style={{ gap: 12 }}>
            <Card color={tone.bg} radius={40} padding={24} style={{ marginHorizontal: 16 }}>
              <Text variant="labelLarge" color={tone.fg}>
                {t('grades.overall')}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
                <Text variant="displayLargeEmph" color={tone.fg}>
                  {formatNum(after?.overall, locale)}
                </Text>
                <Delta before={before?.overall} after={after?.overall} />
              </View>
              {sims.length ? (
                <Text variant="bodyMedium" color={tone.fg}>
                  {formatNum(before?.overall, locale)} → {formatNum(after?.overall, locale)}
                </Text>
              ) : null}
            </Card>

            {sims.length ? (
              <View style={{ paddingHorizontal: 16, gap: 8 }}>
                {sims.map((g) => (
                  <SimRow key={g.id} g={g} onDelete={() => setSim(key, sims.filter((x) => x.id !== g.id))} />
                ))}
              </View>
            ) : (
              <EmptyState icon="flask-outline" title={t('grades.simAdd')} body={t('grades.simBody')} shape="flower" />
            )}

            <SectionHeader title={t('grades.simDelta')} />
            <View style={{ paddingHorizontal: 16, gap: 6 }}>
              {data.subjects
                .filter((s) => sims.some((g) => g.subjectId === s.subject.id))
                .map((s) => (
                  <View key={s.subject.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: c.surfaceContainerLow }}>
                    <SubjectAvatar name={s.subject.name} size={32} />
                    <SubjectName s={s} />
                    <Text variant="bodyMedium" color="onSurfaceVariant">
                      {formatNum(before?.bySubject.get(s.subject.id), locale)} →
                    </Text>
                    <Text variant="titleMediumEmph">{formatNum(after?.bySubject.get(s.subject.id), locale)}</Text>
                    <Delta before={before?.bySubject.get(s.subject.id)} after={after?.bySubject.get(s.subject.id)} />
                  </View>
                ))}
            </View>

            <SectionHeader title={t('grades.simNeeded')} />
            <Card color={c.surfaceContainer} radius={32} style={{ marginHorizontal: 16, gap: 12 }} padding={16}>
              <ChipRow>
                {data.subjects.map((s) => (
                  <SubjectPickChip key={s.subject.id} s={s} selected={targetSubject === s.subject.id} onPress={() => setTargetSubject(s.subject.id)} />
                ))}
              </ChipRow>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextField label={t('grades.simTarget')} value={target} onChangeText={setTarget} keyboardType="decimal-pad" style={{ flex: 1 }} />
                <TextField label={t('grades.simCoef')} value={coef} onChangeText={setCoef} keyboardType="decimal-pad" style={{ flex: 1 }} />
              </View>
              {needed !== undefined && targetSubject ? (
                <View style={{ alignItems: 'center', padding: 8 }}>
                  {needed > 20 ? (
                    <Text variant="titleMediumEmph" color="error">
                      {t('grades.simImpossible')}
                    </Text>
                  ) : (
                    <Text variant="displaySmallEmph" color="primary">
                      {formatNum(Math.max(0, needed), locale)}/20
                    </Text>
                  )}
                </View>
              ) : null}
            </Card>

            <Sheet visible={open} onDismiss={() => setOpen(false)} title={t('grades.simAdd')}>
              <View style={{ gap: 16, paddingBottom: 8 }}>
                <ChipRow>
                  {data.subjects.map((s) => (
                    <SubjectPickChip key={s.subject.id} s={s} selected={subjectId === s.subject.id} onPress={() => setSubjectId(s.subject.id)} />
                  ))}
                </ChipRow>
                <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16 }}>
                  <TextField label={t('grades.simValue')} value={value} onChangeText={setValue} keyboardType="decimal-pad" style={{ flex: 1 }} autoFocus />
                  <TextField label={t('grades.simOutOf')} value={outOf} onChangeText={setOutOf} keyboardType="decimal-pad" style={{ flex: 1 }} />
                  <TextField label={t('grades.simCoef')} value={coef} onChangeText={setCoef} keyboardType="decimal-pad" style={{ flex: 1 }} />
                </View>
                <View style={{ paddingHorizontal: 16 }}>
                  <Button label={t('common.add')} icon="plus" size="m" full disabled={!subjectId || !value} onPress={add} />
                </View>
              </View>
            </Sheet>
          </View>
        )}
      </QueryView>
    </Screen>
  );
}

function SubjectName({ s }: { s: SubjectAverage }) {
  const name = useSubject(s.subject.name, s.color).name;
  return (
    <Text variant="titleSmall" style={{ flex: 1 }} numberOfLines={1}>
      {name}
    </Text>
  );
}
