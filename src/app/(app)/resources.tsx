import { useState } from 'react';
import { View } from 'react-native';

import { Attachments } from '@/components/Attachments';
import { isStale, QueryView } from '@/components/QueryView';
import { SubjectAvatar, useSubjectColors } from '@/components/Subject';
import { Card, EmptyState, IconButton, Screen, Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import { addDays, fmtShort, fmtTime, relativeDay, startOfWeek } from '@/lib/dates';
import { htmlToText } from '@/lib/html';
import { useResources } from '@/pronote/queries';
import type { ResourceItem } from '@/pronote/types';
import { useTheme } from '@/theme';

function ResourceCard({ r }: { r: ResourceItem }) {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const s = useSubjectColors(r.subject.name, r.color);
  return (
    <Card color={c.surfaceContainer} radius={28} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <SubjectAvatar name={r.subject.name} color={r.color} size={40} />
        <View style={{ flex: 1 }}>
          <Text variant="titleSmall">{s.name}</Text>
          <Text variant="bodySmall" color="onSurfaceVariant">
            {relativeDay(t, locale, r.start)} · {fmtTime(locale, r.start)} · {r.teachers.join(', ')}
          </Text>
        </View>
      </View>
      {r.contents.map((ct) => (
        <View key={ct.id} style={{ gap: 6, padding: 12, borderRadius: 20, backgroundColor: c.surfaceContainerHigh }}>
          {ct.category ? (
            <Text variant="labelSmall" color="primary">
              {ct.category}
            </Text>
          ) : null}
          {ct.title ? <Text variant="titleSmall">{ct.title}</Text> : null}
          {ct.description ? (
            <Text variant="bodyMedium" selectable>
              {htmlToText(ct.description)}
            </Text>
          ) : null}
          <Attachments files={ct.files} />
        </View>
      ))}
    </Card>
  );
}

export default function Resources() {
  const { t, locale } = useI18n();
  const [week, setWeek] = useState(() => startOfWeek(Date.now()));
  const q = useResources(week, addDays(week, 6));
  return (
    <Screen
      title={t('res.title')}
      subtitle={`${fmtShort(locale, week)} – ${fmtShort(locale, addDays(week, 6))}`}
      back
      onRefresh={() => q.refetch()}
      refreshing={q.isRefetching}
      stale={isStale(q)}
      actions={
        <>
          <IconButton icon="chevron-left" onPress={() => setWeek(addDays(week, -7))} />
          <IconButton icon="chevron-right" onPress={() => setWeek(addDays(week, 7))} />
        </>
      }>
      <QueryView q={q}>
        {(list) => {
          const withContent = list.filter((r) => r.contents.length);
          return !withContent.length ? (
            <EmptyState icon="bookshelf" title={t('res.empty')} shape="puffy" />
          ) : (
            <View style={{ paddingHorizontal: 16, gap: 8 }}>
              {withContent.map((r) => (
                <ResourceCard key={r.id} r={r} />
              ))}
            </View>
          );
        }}
      </QueryView>
    </Screen>
  );
}
