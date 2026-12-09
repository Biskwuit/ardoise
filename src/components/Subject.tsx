import { View } from 'react-native';

import { useSubject } from '@/lib/subjects';
import { useTheme } from '@/theme';
import { tonalPair } from '@/theme/colors';

/** Small round marker in the subject color. */
export function SubjectAvatar({ name, color, size = 12 }: { name?: string; color?: string; size?: number }) {
  const { dark } = useTheme();
  const s = useSubject(name, color);
  const d = Math.min(size, 12);
  return (
    <View style={{ width: d, alignItems: 'center' }}>
      <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: tonalPair(s.color, dark).main }} />
    </View>
  );
}

export function SubjectBar({ color, height = '100%' as const }: { color?: string; height?: number | '100%' }) {
  const { dark } = useTheme();
  return <View style={{ width: 4, height, borderRadius: 2, backgroundColor: tonalPair(color ?? '#888', dark).main }} />;
}

export function useSubjectColors(name?: string, color?: string) {
  const { dark } = useTheme();
  const s = useSubject(name, color);
  return { ...s, ...tonalPair(s.color, dark) };
}
