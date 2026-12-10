import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { Attachments } from '@/components/Attachments';
import { HomeworkCard } from '@/components/Homework';
import { duration, LessonTags } from '@/components/Lesson';
import { useSubjectColors } from '@/components/Subject';
import { NItem, NList, NText } from '@/components/ui/List';
import { Icon, IconName, Screen } from '@/components/m3';
import { useNow } from '@/hooks/useNow';
import { useI18n } from '@/i18n';
import { addDays, fmtDay, fmtTime, sameDay, startOfDay } from '@/lib/dates';
import { htmlToText } from '@/lib/html';
import { useHomework, useResource } from '@/pronote/queries';
import type { LessonItem } from '@/pronote/types';
import { useTheme } from '@/theme';

function InfoRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const { c } = useTheme();
  return (
    <NItem leading={<Icon name={icon} size={22} color={c.onSurfaceVariant} />}>
      <NText heading="subtitle2">{label}</NText>
      <NText heading="h4">{value}</NText>
    </NItem>
  );
}

/** Live state of the class relative to now: progress while it runs, countdown before. */
function Live({ l, now }: { l: LessonItem; now: number }) {
  const { t } = useI18n();
  if (!sameDay(l.start, now) || l.canceled || now >= l.end) return null;
  const running = now >= l.start;
  const p = running ? (now - l.start) / (l.end - l.start) : 0;
  return (
    <View style={{ marginTop: 14, gap: 6 }}>
      <NText heading="b" color="#FFFFFF" style={{ fontSize: 15 }}>
        {running ? t('tt.remaining', { time: duration(l.end - now) }) : t('tt.startsIn', { time: duration(l.start - now) })}
      </NText>
      {running ? (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: '#ffffff40', overflow: 'hidden' }}>
          <View style={{ width: `${Math.round(p * 100)}%`, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' }} />
        </View>
      ) : null}
    </View>
  );
}

export default function LessonScreen() {
  const { data, friend } = useLocalSearchParams<{ data: string; friend?: string }>();
  const l = JSON.parse(data) as LessonItem;
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const now = useNow(30_000);
  const s = useSubjectColors(l.subject?.name ?? l.title, l.color);
  const res = useResource(friend ? undefined : l.resourceId);
  const day = startOfDay(l.start);
  const hw = useHomework(day, addDays(day, 1));
  const subjectName = l.subject ? s.name : l.title;
  const dayLabel = fmtDay(locale, l.start);
  const rel = sameDay(l.start, now) ? t('common.today') : sameDay(l.start, addDays(startOfDay(now), 1)) ? t('common.tomorrow') : sameDay(l.start, addDays(startOfDay(now), -1)) ? t('common.yesterday') : null;
  // a friend's class: my homework and lesson contents don't apply
  const homework = friend ? [] : (hw.data ?? []).filter((h) => l.subject && h.subject.name === l.subject.name && sameDay(h.deadline, l.start));
  const bg = l.canceled ? c.surfaceContainerHighest : s.main;
  const fg = l.canceled ? c.onSurface : '#FFFFFF';

  return (
    <Screen title={subjectName} subtitle={(friend ? `${t('friends.classOf', { name: friend })} · ` : '') + dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1)} back>
      {/* Hero: the day being viewed stays on top so you always know which day this class is on */}
      <View style={{ marginHorizontal: 16, marginBottom: 20, borderRadius: 16, overflow: 'hidden', backgroundColor: bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#00000020' }}>
          <Icon name="calendar-blank" size={18} color={fg} />
          <NText heading="h4" color={fg} style={{ flex: 1, textTransform: 'capitalize' }} numberOfLines={1}>
            {dayLabel}
          </NText>
          {rel ? (
            <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100, backgroundColor: '#ffffff30' }}>
              <NText heading="b" color={fg} style={{ fontSize: 13 }}>
                {rel}
              </NText>
            </View>
          ) : null}
        </View>
        <View style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff30' }}>
              <NText style={{ fontSize: 28, lineHeight: 34 }}>{s.emoji}</NText>
            </View>
            <View style={{ flex: 1 }}>
              <NText heading="h3" color={fg} numberOfLines={2} style={l.canceled ? { textDecorationLine: 'line-through' } : null}>
                {subjectName}
              </NText>
              <NText style={{ fontFamily: 'Fixel-SemiBold', fontSize: 26, lineHeight: 32 }} color={fg}>
                {fmtTime(locale, l.start)} – {fmtTime(locale, l.end)}
              </NText>
              <NText heading="b" color={fg} style={{ opacity: 0.8, fontSize: 14 }}>
                {duration(l.end - l.start)}
              </NText>
            </View>
          </View>
          <View style={{ marginTop: 12 }}>
            <LessonTags l={l} />
          </View>
          <Live l={l} now={now} />
        </View>
      </View>

      <NList header={t('tt.info')}>
        <InfoRow icon="door" label={t('tt.roomLabel')} value={l.rooms.length ? l.rooms.join(', ') : t('tt.noRoom')} />
        <InfoRow icon="account-tie-outline" label={t('tt.teachers')} value={l.teachers.length ? l.teachers.join(', ') : t('tt.noTeacher')} />
        {l.groups.length ? <InfoRow icon="account-group-outline" label={t('tt.groups')} value={l.groups.join(', ')} /> : null}
        {l.virtual.length ? <InfoRow icon="video-outline" label="Visio" value={l.virtual.join(', ')} /> : null}
        {l.notes ? <InfoRow icon="note-text-outline" label={t('tt.notes')} value={l.notes} /> : null}
      </NList>

      {homework.length ? (
        <View>
          <NText heading="subtitle3" style={{ marginHorizontal: 28, marginBottom: 6 }}>
            {t('tt.hwForLesson')}
          </NText>
          {homework.map((h) => (
            <HomeworkCard key={h.id} hw={h} />
          ))}
        </View>
      ) : null}

      {l.resourceId && !friend ? (
        <NList header={t('tt.lessonContent')}>
          {res.isLoading ? (
            <NItem>
              <ActivityIndicator />
            </NItem>
          ) : (
            (res.data?.contents ?? []).map((ct) => (
              <NItem key={ct.id}>
                {ct.category ? (
                  <NText heading="subtitle2" color={s.main}>
                    {ct.category}
                  </NText>
                ) : null}
                {ct.title ? <NText heading="h4">{ct.title}</NText> : null}
                {ct.description ? <NText heading="p2">{htmlToText(ct.description)}</NText> : null}
                <Attachments files={ct.files} />
              </NItem>
            ))
          )}
        </NList>
      ) : null}
    </Screen>
  );
}
