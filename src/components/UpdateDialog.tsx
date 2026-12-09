import { useEffect } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { create } from 'zustand';

import { Markdown } from '@/components/Markdown';
import { Button, Dialog, snack, Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import { checkForUpdate, currentVersion, downloadAndInstall, type Update } from '@/lib/updater';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';

type UpdaterState = {
  update: Update | null;
  open: boolean;
  checking: boolean;
  progress: number | null; // null = not downloading
  set: (p: Partial<UpdaterState>) => void;
};

export const useUpdater = create<UpdaterState>((set) => ({ update: null, open: false, checking: false, progress: null, set }));

const AUTO_INTERVAL = 6 * 3600 * 1000;

/** Manual check (settings) or automatic one (app start). Returns true if an update was found. */
export async function runUpdateCheck(manual: boolean) {
  const st = useUpdater.getState();
  if (st.checking) return false;
  st.set({ checking: true });
  try {
    const u = await checkForUpdate();
    useSettings.getState().set({ lastUpdateCheck: Date.now() });
    useUpdater.getState().set({ update: u, open: !!u });
    return !!u;
  } catch (e) {
    if (manual) throw e;
    console.warn('[updater] check failed:', e instanceof Error ? e.message : String(e));
    return false;
  } finally {
    useUpdater.getState().set({ checking: false });
  }
}

const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} Mo`;

/** Mounted once in the app layout: checks at start (at most every 6 h) and shows the update dialog. */
export function UpdateDialog() {
  const { t } = useI18n();
  const { c } = useTheme();
  const { update, open, progress, set } = useUpdater();

  useEffect(() => {
    const s = useSettings.getState();
    if (s.autoUpdateCheck && Date.now() - s.lastUpdateCheck > AUTO_INTERVAL) runUpdateCheck(false);
  }, []);

  if (!update) return null;
  const downloading = progress !== null;

  const install = async () => {
    set({ progress: 0 });
    try {
      await downloadAndInstall(update, (p) => set({ progress: p }));
      set({ open: false });
    } catch (e) {
      console.warn('[updater] install failed:', e instanceof Error ? e.message : String(e));
      snack(t('upd.error'));
    } finally {
      set({ progress: null });
    }
  };

  return (
    <Dialog
      visible={open}
      onDismiss={() => !downloading && set({ open: false })}
      icon="download"
      title={t('upd.title', { v: update.version })}
      actions={
        downloading ? null : (
          <>
            <Button label={t('upd.later')} variant="text" onPress={() => set({ open: false })} />
            <Button label={t('upd.install')} onPress={install} />
          </>
        )
      }>
      <Text variant="bodyMedium" color="onSurfaceVariant">
        {t('upd.body', { from: currentVersion(), to: update.version, size: mb(update.size) })}
      </Text>
      {update.notes ? (
        <ScrollView style={{ maxHeight: 220 }}>
          <Markdown text={update.notes} />
        </ScrollView>
      ) : null}
      {downloading ? (
        <View style={{ gap: 8 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceContainerHighest, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round((progress ?? 0) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: c.primary }} />
          </View>
          <Text variant="labelMedium" color="onSurfaceVariant">
            {t('upd.downloading', { p: Math.round((progress ?? 0) * 100) })}
          </Text>
        </View>
      ) : (
        <Text variant="labelMedium" color="primary" onPress={() => Linking.openURL(update.pageUrl)}>
          {t('upd.seeRelease')}
        </Text>
      )}
    </Dialog>
  );
}
