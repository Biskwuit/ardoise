import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { openUrl } from '@/components/Attachments';
import { useSubjectColors } from '@/components/Subject';
import { NItem, NList, NText } from '@/components/ui/List';
import { Icon } from '@/components/m3';
import { htmlToText } from '@/lib/html';
import { useToggleHomework } from '@/pronote/queries';
import type { HomeworkItem } from '@/pronote/types';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

const DONE = '#159C5E';

/** Round checkbox. No scale animation: a 0 scale crashes Android. */
export function DoneCheck({ hw, size = 26 }: { hw: HomeworkItem; size?: number }) {
  const { c } = useTheme();
  const toggle = useToggleHomework();
  return (
    <Pressable
      hitSlop={12}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: hw.done }}
      onPress={() => {
        if (!hw.done) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        else Haptics.selectionAsync().catch(() => {});
        toggle.mutate({ hw, done: !hw.done });
      }}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor: hw.done ? DONE : withAlpha(c.onSurface, 0.35),
        backgroundColor: hw.done ? DONE : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {hw.done ? <Icon name="check" size={size * 0.7} color="#FFFFFF" /> : null}
    </Pressable>
  );
}

const open = (hw: HomeworkItem) => router.push({ pathname: '/homework/[id]', params: { id: hw.id, data: JSON.stringify(hw) } });

/** Homework tab: one grouped list per homework (main row + one row per attachment). */
export function HomeworkCard({ hw }: { hw: HomeworkItem; showDate?: string }) {
  const s = useSubjectColors(hw.subject.name, hw.color);
  const { c } = useTheme();
  return (
    <NList style={{ marginBottom: 10 }}>
      <NItem
        leading={<DoneCheck hw={hw} />}
        trailing={hw.returnKind === 2 ? <Icon name={hw.uploaded ? 'file-check-outline' : 'file-upload-outline'} size={20} color={c.outline} /> : undefined}
        onPress={() => open(hw)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }} />
          <NText heading="subtitle1" numberOfLines={1} style={{ fontSize: 14, paddingRight: 10, textTransform: 'uppercase', flex: 1 }}>
            {s.name}
          </NText>
        </View>
        <NText style={hw.done ? { opacity: 0.5 } : undefined} numberOfLines={6}>
          {htmlToText(hw.description)}
        </NText>
      </NItem>
      {hw.attachments.map((f, i) => (
        <NItem key={i} leading={<Icon name={f.isLink ? 'open-in-new' : 'file-outline'} size={20} color={c.onSurface} />} onPress={() => openUrl(f.url)}>
          <NText heading="h4" numberOfLines={1}>
            {f.name}
          </NText>
          <NText heading="p2" numberOfLines={1}>
            {f.url}
          </NText>
        </NItem>
      ))}
    </NList>
  );
}

/** Home "Travail à faire" row: checkbox, subject dot + name, description. */
export function HomeworkRow({ hw }: { hw: HomeworkItem }) {
  const s = useSubjectColors(hw.subject.name, hw.color);
  const { c } = useTheme();
  return (
    <Pressable onPress={() => open(hw)} android_ripple={{ color: withAlpha(c.onSurface, 0.08) }} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 }}>
      <DoneCheck hw={hw} />
      <View style={{ flex: 1, paddingHorizontal: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }} />
          <NText heading="h4" numberOfLines={1} style={{ flex: 1 }}>
            {s.name}
          </NText>
        </View>
        <NText style={[{ fontSize: 15 }, hw.done ? { opacity: 0.5 } : null]} numberOfLines={3}>
          {htmlToText(hw.description)}
        </NText>
      </View>
    </Pressable>
  );
}
