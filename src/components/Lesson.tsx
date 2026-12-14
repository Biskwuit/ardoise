import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useSubjectColors } from '@/components/Subject';
import { NText } from '@/components/ui/List';
import { Icon, Tag } from '@/components/m3';
import { useI18n } from '@/i18n';
import { fmtTime } from '@/lib/dates';
import type { LessonItem } from '@/pronote/types';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

/** `friend`: name of the friend whose class this is (their timetable is shown read-only). */
export function openLesson(l: LessonItem, friend?: string) {
  router.push({ pathname: '/lesson', params: { data: JSON.stringify(l), ...(friend ? { friend } : {}) } });
}

export function LessonTags({ l }: { l: LessonItem }) {
  const { c } = useTheme();
  const { t } = useI18n();
  const tags = [
    l.canceled && <Tag key="c" label={l.status || t('tt.canceled')} bg={c.errorContainer} fg={c.onErrorContainer} />,
    !l.canceled && l.status && <Tag key="s" label={l.status} bg={c.tertiaryContainer} fg={c.onTertiaryContainer} />,
    l.test && <Tag key="t" label={t('tt.test')} bg={c.warningContainer} fg={c.onWarningContainer} />,
    l.exempted && <Tag key="e" label={t('tt.exempted')} bg={c.surfaceContainerHighest} fg={c.onSurfaceVariant} />,
    l.kind === 'detention' && <Tag key="d" label={t('tt.detention')} bg={c.errorContainer} fg={c.onErrorContainer} />,
    l.kind === 'activity' && <Tag key="a" label={t('tt.activity')} bg={c.tertiaryContainer} fg={c.onTertiaryContainer} />,
  ].filter(Boolean);
  if (!tags.length) return null;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tags}</View>;
}

export function duration(ms: number) {
  const m = Math.round(ms / 60000);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  if (r < 9) return `${h} h`;
  if (r > 49) return `${h + 1} h`;
  return `${h} h ${String(r).padStart(2, '0')}`;
}

/** Bright red for canceled classes / absent teachers. */
export const CANCEL_RED = '#FF0000';

/** Color of a class that has already happened. */
export const PAST_GREY = '#8E8E93';

/** Status pill tinted with the subject color (red when canceled). */
function StatusPill({ l, color }: { l: LessonItem; color: string }) {
  const { t } = useI18n();
  const label = l.canceled ? l.status || t('tt.canceled') : l.status || (l.test ? t('tt.test') : l.exempted ? t('tt.exempted') : null);
  if (!label) return null;
  const bg = l.canceled ? CANCEL_RED : withAlpha(color, 0.13);
  return (
    <View style={{ alignSelf: 'flex-start', marginTop: 10, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: bg }}>
      <NText heading="b" style={{ fontSize: 15, color: l.canceled ? '#FFFFFF' : color }}>
        {label}
      </NText>
    </View>
  );
}

/** Timetable card: time column, then a white card with a 4px subject color strip. */
export function LessonCard({ l, past = false, friend }: { l: LessonItem; compact?: boolean; past?: boolean; friend?: string }) {
  const { locale, t } = useI18n();
  const { c, dark } = useTheme();
  const s = useSubjectColors(l.subject?.name ?? l.title, l.color);
  const color = past ? PAST_GREY : s.color;
  return (
    <View style={{ flexDirection: 'row', marginBottom: 8, paddingHorizontal: 8 }}>
      <View style={{ width: 56, marginRight: 10, marginLeft: 4, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
        <NText heading="h3" numberOfLines={1}>
          {fmtTime(locale, l.start)}
        </NText>
        <NText heading="p2" numberOfLines={1} style={{ fontSize: 15, opacity: 0.5 }}>
          {fmtTime(locale, l.end)}
        </NText>
      </View>
      <Pressable
        onPress={() => openLesson(l, friend)}
        android_ripple={{ color: withAlpha(c.onSurface, 0.1), foreground: true }}
        style={{ flex: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: dark ? '#111111' : '#FFFFFF', elevation: 1 }}>
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: withAlpha(color, 0.07) }}>
          <View style={{ width: 4, backgroundColor: l.canceled ? CANCEL_RED : color }} />
          <View style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 1 }}>
            <View style={{ opacity: l.canceled || l.exempted ? 0.5 : 1 }}>
            <NText heading="subtitle1" style={{ fontSize: 14, opacity: 0.4, marginBottom: 2 }}>
              {duration(l.end - l.start)}
            </NText>
            <NText heading="h4" style={{ fontSize: 17, marginBottom: 10, textDecorationLine: l.canceled ? 'line-through' : 'none' }} numberOfLines={2}>
              {l.subject ? s.name : l.title}
            </NText>
            <NText heading="b" style={{ fontSize: 14.5 }} numberOfLines={1}>
              {l.rooms.join(', ') || t('tt.noRoom')}
            </NText>
            <NText heading="p2" style={{ fontSize: 14.5, opacity: 0.5 }} numberOfLines={1}>
              {l.teachers.join(', ') || t('tt.noTeacher')}
            </NText>
            </View>
            <StatusPill l={l} color={color} />
          </View>
        </View>
      </Pressable>
    </View>
  );
}

/** Compact row used in the home "Votre journée" box. */
export function DayLessonRow({ l, past = false }: { l: LessonItem; past?: boolean }) {
  const { locale, t } = useI18n();
  const { c } = useTheme();
  const s = useSubjectColors(l.subject?.name ?? l.title, l.color);
  const color = past ? PAST_GREY : s.color;
  return (
    <Pressable
      onPress={() => openLesson(l)}
      android_ripple={{ color: withAlpha(c.onSurface, 0.08) }}
      style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
      <View style={{ width: 50, justifyContent: 'space-between' }}>
        <NText heading="b" style={{ textAlign: 'right' }}>
          {fmtTime(locale, l.start)}
        </NText>
        <NText heading="p2" style={{ textAlign: 'right', opacity: 0.5 }}>
          {fmtTime(locale, l.end)}
        </NText>
      </View>
      <View style={{ width: 5, borderRadius: 8, backgroundColor: l.canceled ? CANCEL_RED : color }} />
      <View style={{ flex: 1 }}>
        <View style={{ opacity: l.canceled ? 0.5 : 1 }}>
        <NText heading="h4" style={{ marginBottom: 8, textDecorationLine: l.canceled ? 'line-through' : 'none' }} numberOfLines={1}>
          {l.subject ? s.name : l.title}
        </NText>
        {l.teachers.length ? (
          <NText heading="p" style={{ opacity: 0.5 }} numberOfLines={1}>
            {l.teachers.join(', ')}
          </NText>
        ) : null}
        <NText heading="p" style={{ fontFamily: 'Fixel-Medium' }} numberOfLines={1}>
          {l.rooms.join(', ') || t('tt.noRoom')}
        </NText>
        </View>
        {l.status || l.canceled ? (
          <View style={{ alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: l.canceled ? CANCEL_RED : withAlpha(color, 0.13) }}>
            <NText heading="b" style={{ fontSize: 15, color: l.canceled ? '#FFFFFF' : color }}>
              {l.status || t('tt.canceled')}
            </NText>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** "Pause méridienne · 1 h 30" separator between two classes. */
export function TimeSeparator({ from, to, inset = 0 }: { from: number; to: number; inset?: number }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const lunch = new Date(from).getHours() < 13 && new Date(to).getHours() >= 12;
  return (
    <View style={{ marginLeft: inset, marginRight: inset ? 8 : 12, marginBottom: 8, marginTop: inset ? 0 : 4, height: 36, borderRadius: 10, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, backgroundColor: withAlpha(c.onSurface, 0.05) }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name={lunch ? 'silverware-fork-knife' : 'white-balance-sunny'} size={18} color={c.onSurface} />
        <NText heading="b" style={{ fontSize: 15, flexShrink: 0 }}>
          {lunch ? t('tt.lunch') : t('tt.free')}
        </NText>
      </View>
      <NText heading="p" style={{ fontSize: 15, fontFamily: 'Fixel-Medium' }}>
        {duration(to - from)}
      </NText>
    </View>
  );
}
