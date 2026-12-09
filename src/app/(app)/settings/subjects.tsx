import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { SubjectAvatar } from '@/components/Subject';
import { Button, EmptyState, ListGroup, ListItem, MorphPressable, Screen, Sheet, Text, TextField } from '@/components/m3';
import { useI18n } from '@/i18n';
import { defaultEmoji, subjectKey, useSubject } from '@/lib/subjects';
import type { GradesData, HomeworkItem, LessonItem } from '@/pronote/types';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

const COLORS = ['#E53935', '#D81B60', '#8E24AA', '#5E35B1', '#3949AB', '#1E88E5', '#039BE5', '#00ACC1', '#00897B', '#43A047', '#7CB342', '#C0CA33', '#FDD835', '#FFB300', '#FB8C00', '#F4511E', '#6D4C41', '#757575'];
const EMOJIS = ['📐', '📚', '🇬🇧', '🇪🇸', '🇩🇪', '🏛️', '🌍', '⚗️', '🧬', '⚽', '🎵', '🎨', '🛠️', '💻', '🤔', '📈', '🏺', '⚖️', '🔬', '🎭', '🧮', '✏️', '🌱', '🚀'];

/** Collect subject names (and PRONOTE colors) from every cached query. */
function useKnownSubjects() {
  const qc = useQueryClient();
  return useMemo(() => {
    const m = new Map<string, string | undefined>();
    for (const [key, data] of qc.getQueriesData<unknown>({})) {
      const kind = key[1];
      if (kind === 'grades') for (const s of (data as GradesData | undefined)?.subjects ?? []) m.set(s.subject.name, s.color);
      if (kind === 'timetable') for (const l of (data as LessonItem[] | undefined) ?? []) if (l.subject) m.set(l.subject.name, m.get(l.subject.name) ?? l.color);
      if (kind === 'homework') for (const h of (data as HomeworkItem[] | undefined) ?? []) m.set(h.subject.name, m.get(h.subject.name) ?? h.color);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [qc]);
}

function Row({ name, color, first, last, onPress }: { name: string; color?: string; first: boolean; last: boolean; onPress: () => void }) {
  const s = useSubject(name, color);
  return <ListItem segmented first={first} last={last} leading={<SubjectAvatar name={name} color={color} size={40} />} title={s.name} subtitle={name} onPress={onPress} />;
}

export default function SubjectsSettings() {
  const { t } = useI18n();
  const { c } = useTheme();
  const list = useKnownSubjects();
  const subjects = useSettings((s) => s.subjects);
  const setSubject = useSettings((s) => s.setSubject);
  const [editing, setEditing] = useState<string | null>(null);
  const custom = editing ? subjects[subjectKey(editing)] ?? {} : {};

  return (
    <Screen title={t('set.subjects')} subtitle={t('set.subjectsDesc')} back>
      {!list.length ? (
        <EmptyState icon="palette-outline" title={t('common.empty')} />
      ) : (
        <ListGroup>
          {list.map(([name, color], i) => (
            <Row key={name} name={name} color={color} first={i === 0} last={i === list.length - 1} onPress={() => setEditing(name)} />
          ))}
        </ListGroup>
      )}
      <Sheet visible={!!editing} onDismiss={() => setEditing(null)} title={editing ?? ''}>
        {editing ? (
          <View style={{ paddingHorizontal: 16, gap: 16 }}>
            <TextField label={t('set.subjectAlias')} value={custom.alias ?? ''} placeholder={editing} onChangeText={(v) => setSubject(subjectKey(editing), { alias: v })} />
            <Text variant="titleSmall">{t('set.subjectEmoji')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {EMOJIS.map((e) => {
                const sel = (custom.emoji ?? defaultEmoji(editing)) === e;
                return (
                  <MorphPressable key={e} radius={sel ? 14 : 22} pressedRadius={10} haptic onPress={() => setSubject(subjectKey(editing), { emoji: e })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? c.primaryContainer : c.surfaceContainerHighest }}>
                    <Text style={{ fontSize: 22 }}>{e}</Text>
                  </MorphPressable>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {COLORS.map((col) => {
                const sel = custom.color === col;
                return (
                  <MorphPressable key={col} radius={sel ? 12 : 20} pressedRadius={8} haptic onPress={() => setSubject(subjectKey(editing), { color: col })} style={{ width: 40, height: 40, backgroundColor: col, borderWidth: sel ? 3 : 0, borderColor: c.onSurface }} />
                );
              })}
            </View>
            <Button label={t('common.reset')} icon="restore" variant="outlined" full onPress={() => { setSubject(subjectKey(editing), null); setEditing(null); }} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
