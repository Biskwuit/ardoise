import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/m3';
import { useTheme } from '@/theme';

/** PRONOTE names are "LASTNAME Firstname": pick the first non-uppercase word. */
export function firstName(full?: string) {
  if (!full) return '';
  const parts = full.split(/\s+/);
  const given = parts.filter((p) => p !== p.toUpperCase() || p.length === 1);
  return given[0] ?? parts[parts.length - 1];
}

export function Avatar({ url, name, size = 40, onPress }: { url?: string; name: string; size?: number; onPress?: () => void }) {
  const { c } = useTheme();
  const initials = firstName(name).charAt(0).toUpperCase() || '?';
  const content = url ? (
    <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="titleMedium" color="onPrimaryContainer">
        {initials}
      </Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }} accessibilityRole="button">
      {content}
    </Pressable>
  );
}
