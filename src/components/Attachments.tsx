import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { Chip } from '@/components/m3';
import type { FileRef } from '@/pronote/types';

export const openUrl = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

export function Attachments({ files }: { files: FileRef[] }) {
  if (!files.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {files.map((f) => (
        <Chip key={f.id + f.url} icon={f.isLink ? 'link-variant' : 'paperclip'} label={f.name || 'Fichier'} onPress={() => openUrl(f.url)} />
      ))}
    </View>
  );
}
