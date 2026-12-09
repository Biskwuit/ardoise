import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useReducer } from 'react';
import { View } from 'react-native';

import { Attachments, openUrl } from '@/components/Attachments';
import { DoneCheck } from '@/components/Homework';
import { SubjectAvatar, useSubjectColors } from '@/components/Subject';
import { Button, Card, Icon, Screen, Tag, Text } from '@/components/m3';
import { TKey, useI18n } from '@/i18n';
import { fmtDay } from '@/lib/dates';
import { extractLinks, htmlToText } from '@/lib/html';
import type { HomeworkItem } from '@/pronote/types';
import { useTheme } from '@/theme';

/** Look the homework up in any cached homework query so the "done" state stays live. */
function useLiveHomework(id: string, fallback: HomeworkItem) {
  const qc = useQueryClient();
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => qc.getQueryCache().subscribe(() => force()), [qc]);
  const all = qc.getQueriesData<HomeworkItem[]>({ predicate: (q) => q.queryKey[1] === 'homework' });
  for (const [, list] of all) {
    const hit = list?.find((h) => h.id === id);
    if (hit) return hit;
  }
  return fallback;
}

export default function HomeworkDetail() {
  const { id, data } = useLocalSearchParams<{ id: string; data: string }>();
  const hw = useLiveHomework(id, JSON.parse(data));
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const s = useSubjectColors(hw.subject.name, hw.color);
  const links = extractLinks(hw.description);

  return (
    <Screen title={s.name} subtitle={t('hw.due', { date: fmtDay(locale, hw.deadline) })} back>
      <Card color={s.container} radius={40} padding={20} style={{ marginHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <SubjectAvatar name={hw.subject.name} color={hw.color} size={64} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text variant="titleLargeEmph" color={s.onContainer}>
              {hw.done ? t('hw.done') : t('hw.todo')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {hw.difficulty ? <Tag label={t(`hw.difficulty.${hw.difficulty}` as TKey)} bg={c.surface} fg={s.onContainer} icon="gauge" /> : null}
              {hw.length ? <Tag label={t('common.minutes', { n: hw.length })} bg={c.surface} fg={s.onContainer} icon="timer-outline" /> : null}
            </View>
          </View>
          <DoneCheck hw={hw} size={48} />
        </View>
      </Card>
      <Card color={c.surfaceContainer} radius={28} style={{ margin: 16, gap: 12 }}>
        <Text variant="bodyLarge" selectable>
          {htmlToText(hw.description)}
        </Text>
        {hw.themes.length ? (
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {hw.themes.map((th) => (
              <Tag key={th} label={th} bg={c.secondaryContainer} fg={c.onSecondaryContainer} />
            ))}
          </View>
        ) : null}
        {links.length ? (
          <View style={{ gap: 4 }}>
            {links.map((l) => (
              <Button key={l.url} label={l.label} variant="text" icon="open-in-new" onPress={() => openUrl(l.url)} />
            ))}
          </View>
        ) : null}
      </Card>
      <Button
        label={t('ai.hwHelp')}
        icon="shimmer"
        variant="tonal"
        style={{ marginHorizontal: 16, marginBottom: 16, alignSelf: 'flex-start' }}
        onPress={() =>
          router.push({
            pathname: '/assistant',
            params: { prompt: t('ai.hwPrompt', { subject: hw.subject.name, date: fmtDay(locale, hw.deadline), text: htmlToText(hw.description) }) },
          })
        }
      />
      {hw.attachments.length ? (
        <View style={{ marginHorizontal: 16, gap: 8 }}>
          <Text variant="titleSmall" color="primary">
            {t('common.attachments')}
          </Text>
          <Attachments files={hw.attachments} />
        </View>
      ) : null}
      {hw.returnKind ? (
        <Card color={c.surfaceContainerLow} radius={28} style={{ margin: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Icon name={hw.uploaded ? 'file-check-outline' : 'tray-arrow-up'} color={hw.uploaded ? 'success' : 'primary'} />
            <View style={{ flex: 1 }}>
              <Text variant="labelMedium" color="onSurfaceVariant">
                {t('hw.return')}
              </Text>
              <Text variant="bodyLarge">{t(`hw.return.${hw.returnKind}` as TKey)}</Text>
            </View>
          </View>
          {hw.uploaded ? (
            <View style={{ marginTop: 8 }}>
              <Attachments files={[hw.uploaded]} />
            </View>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
