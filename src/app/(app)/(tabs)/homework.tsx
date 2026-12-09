import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { HomeworkCard } from '@/components/Homework';
import { NText } from '@/components/ui/List';
import { isStale, QueryView } from '@/components/QueryView';
import { Chip, ChipRow, EmptyState, IconButton, Screen } from '@/components/m3';
import { useNow } from '@/hooks/useNow';
import { useI18n } from '@/i18n';
import { addDays, fmtShort, relativeDay, startOfDay, startOfWeek } from '@/lib/dates';
import { useSubject } from '@/lib/subjects';
import { useHomework } from '@/pronote/queries';
import type { HomeworkItem } from '@/pronote/types';

function SubjectChip({ name, selected, onPress }: { name: string; selected: boolean; onPress: () => void }) {
  const s = useSubject(name);
  return <Chip label={s.name} selected={selected} onPress={onPress} />;
}

export default function Homework() {
  const { t, locale } = useI18n();
  const now = useNow(60_000);
  const [week, setWeek] = useState(() => startOfWeek(Date.now()));
  const [hideDone, setHideDone] = useState(false);
  const [subject, setSubject] = useState<string | null>(null);
  const q = useHomework(week, addDays(week, 6));

  const list = useMemo(() => q.data ?? [], [q.data]);
  const subjects = useMemo(() => [...new Set(list.map((h) => h.subject.name))], [list]);
  const groups = useMemo(() => {
    const m = new Map<number, HomeworkItem[]>();
    for (const h of list) {
      if ((hideDone && h.done) || (subject && h.subject.name !== subject)) continue;
      const k = startOfDay(h.deadline).getTime();
      m.set(k, [...(m.get(k) ?? []), h]);
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [list, hideDone, subject]);
  const done = list.filter((h) => h.done).length;

  return (
    <Screen
      inTabs
      title={t('hw.title')}
      subtitle={`${fmtShort(locale, week)} – ${fmtShort(locale, addDays(week, 6))}${list.length ? ` · ${t('hw.progress', { done, total: list.length })}` : ''}`}
      onRefresh={() => q.refetch()}
      refreshing={q.isRefetching}
      stale={isStale(q)}
      actions={
        <>
          <IconButton icon="chevron-left" onPress={() => setWeek(addDays(week, -7))} />
          <IconButton icon="calendar-today" onPress={() => setWeek(startOfWeek(now))} />
          <IconButton icon="chevron-right" onPress={() => setWeek(addDays(week, 7))} />
        </>
      }
      header={
        list.length ? (
          <View style={{ marginBottom: 4 }}>
            <ChipRow>
              <Chip label={t('hw.hideDone')} selected={hideDone} onPress={() => setHideDone(!hideDone)} />
              {subjects.map((s) => (
                <SubjectChip key={s} name={s} selected={subject === s} onPress={() => setSubject(subject === s ? null : s)} />
              ))}
            </ChipRow>
          </View>
        ) : null
      }>
      <QueryView q={q}>
        {() =>
          groups.length === 0 ? (
            <EmptyState icon="book-check-outline" title={t('hw.empty')} />
          ) : (
            <View>
              {groups.map(([day, items]) => (
                <View key={day}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginHorizontal: 32, marginTop: 12, marginBottom: 8 }}>
                    <NText heading="subtitle3" style={{ fontFamily: 'Fixel-SemiBold', fontSize: 14 }}>
                      {relativeDay(t, locale, day)}
                    </NText>
                    <NText heading="subtitle2">
                      {items.filter((h) => h.done).length}/{items.length}
                    </NText>
                  </View>
                  {items.map((h) => (
                    <HomeworkCard key={h.id} hw={h} />
                  ))}
                </View>
              ))}
            </View>
          )
        }
      </QueryView>
    </Screen>
  );
}
