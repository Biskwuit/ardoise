import { router } from 'expo-router';
import { View } from 'react-native';
import { runUpdateCheck, useUpdater } from '@/components/UpdateDialog';
import { currentVersion } from '@/lib/updater';

import { ButtonGroup, Card, Chip, ChipRow, Icon, ListGroup, ListItem, MorphPressable, Screen, SectionHeader, snack, Switch, Text } from '@/components/m3';
import { TKey, useI18n } from '@/i18n';
import { queryClient } from '@/pronote/queries';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { buildColorScheme, SchemeVariant, SEED_PRESETS } from '@/theme/colors';

function Swatch({ seed, selected, onPress }: { seed: string; selected: boolean; onPress: () => void }) {
  const { dark } = useTheme();
  const variant = useSettings((x) => x.variant);
  const s = buildColorScheme(seed, dark, variant);
  return (
    <MorphPressable onPress={onPress} radius={selected ? 18 : 28} pressedRadius={12} haptic style={{ width: 56, height: 56, backgroundColor: s.surfaceContainerHighest, padding: 8 }}>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 20, overflow: 'hidden' }}>
        <View style={{ width: '100%', height: '50%', backgroundColor: s.primary }} />
        <View style={{ width: '50%', height: '50%', backgroundColor: s.secondaryContainer }} />
        <View style={{ width: '50%', height: '50%', backgroundColor: s.tertiaryContainer }} />
      </View>
      {selected ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: s.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={16} color={s.onPrimary} />
          </View>
        </View>
      ) : null}
    </MorphPressable>
  );
}

export default function Settings() {
  const { t } = useI18n();
  const { c } = useTheme();
  const st = useSettings();
  const checking = useUpdater((u) => u.checking);
  const variants: SchemeVariant[] = ['expressive', 'tonalSpot', 'vibrant', 'fidelity', 'monochrome'];

  return (
    <Screen title={t('set.title')} back>
      <SectionHeader title={t('set.appearance')} style={{ marginTop: 0 }} />
      <View style={{ paddingHorizontal: 16, gap: 16 }}>
        <ButtonGroup
          value={st.themeMode}
          onChange={(v) => st.set({ themeMode: v })}
          options={[
            { value: 'system', label: t('set.theme.system'), icon: 'theme-light-dark' },
            { value: 'light', label: t('set.theme.light'), icon: 'white-balance-sunny' },
            { value: 'dark', label: t('set.theme.dark'), icon: 'weather-night' },
          ]}
        />
        <Card color={c.surfaceContainer} radius={32} style={{ gap: 12 }}>
          <Text variant="titleSmall">{t('set.color')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SEED_PRESETS.map((s) => (
              <Swatch key={s} seed={s} selected={st.seed === s} onPress={() => st.set({ seed: s })} />
            ))}
          </View>
          <Text variant="titleSmall" style={{ marginTop: 4 }}>
            {t('set.variant')}
          </Text>
        </Card>
      </View>
      <View style={{ marginTop: -8, marginBottom: 8 }}>
        <ChipRow>
          {variants.map((v) => (
            <Chip key={v} label={t(`set.variant.${v}` as TKey)} selected={st.variant === v} onPress={() => st.set({ variant: v })} />
          ))}
        </ChipRow>
      </View>
      <ListGroup style={{ marginTop: 8 }}>
        <ListItem segmented first last icon="circle-half-full" title={t('set.pureBlack')} trailing={<Switch value={st.pureBlack} onValueChange={(v) => st.set({ pureBlack: v })} />} />
      </ListGroup>

      <SectionHeader title={t('set.language')} />
      <View style={{ paddingHorizontal: 16 }}>
        <ButtonGroup
          value={st.language}
          onChange={(v) => st.set({ language: v })}
          options={[
            { value: 'system', label: t('set.language.system') },
            { value: 'fr', label: 'Français' },
            { value: 'en', label: 'English' },
          ]}
        />
      </View>

      <SectionHeader title={t('more.title')} />
      <ListGroup>
        <ListItem segmented first icon="palette-swatch-outline" title={t('set.subjects')} subtitle={t('set.subjectsDesc')} onPress={() => router.push('/settings/subjects')} />
        <ListItem segmented last icon="bell-outline" title={t('set.notifications')} onPress={() => router.push('/settings/notifications')} />
      </ListGroup>

      <SectionHeader title={t('set.data')} />
      <ListGroup>
        <ListItem segmented first icon="silverware-fork-knife" title={t('set.canteen')} subtitle={t('set.canteenSub')} trailing={<Switch value={st.canteenEnabled} onValueChange={(v) => st.set({ canteenEnabled: v })} />} />
        <ListItem segmented icon="cancel" title={t('set.canceled')} trailing={<Switch value={st.showCanceledClasses} onValueChange={(v) => st.set({ showCanceledClasses: v })} />} />
        <ListItem
          segmented
          last
          icon="database-remove-outline"
          title={t('set.clearCache')}
          onPress={() => {
            queryClient.clear();
            snack(t('set.cacheCleared'));
          }}
        />
      </ListGroup>

      <SectionHeader title={t('upd.section')} />
      <ListGroup>
        <ListItem
          segmented
          first
          icon="download"
          title={checking ? t('upd.checking') : t('upd.check')}
          subtitle={t('set.version', { v: currentVersion() })}
          onPress={async () => {
            try {
              const found = await runUpdateCheck(true);
              if (!found) snack(t('upd.upToDate'));
            } catch {
              snack(t('upd.checkError'));
            }
          }}
        />
        <ListItem segmented last icon="refresh" title={t('upd.auto')} subtitle={t('upd.autoSub')} trailing={<Switch value={st.autoUpdateCheck} onValueChange={(v) => st.set({ autoUpdateCheck: v })} />} />
      </ListGroup>

      <SectionHeader title={t('set.about')} />
      <Card color={c.surfaceContainerLow} radius={28} style={{ marginHorizontal: 16, gap: 6 }}>
        <Text variant="titleMediumEmph">Ardoise</Text>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('set.version', { v: currentVersion() })}
        </Text>
        <Text variant="bodyMedium" color="onSurfaceVariant">
          {t('set.aboutBody')}
        </Text>
      </Card>
    </Screen>
  );
}
