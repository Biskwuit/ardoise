import { Href, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { avatarOf } from '@/lib/avatar';
import { Button, Card, Chip, Dialog, Icon, IconButton, Screen, snack, Tag, Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import { queryClient } from '@/pronote/queries';
import { dropSession, selectChild } from '@/pronote/session';
import { StoredAccount, tokens, useAccounts } from '@/store/accounts';
import { useTheme } from '@/theme';

export default function Accounts() {
  const { t } = useI18n();
  const { c } = useTheme();
  const { accounts, activeId, setActive, remove } = useAccounts();
  const [confirm, setConfirm] = useState<StoredAccount | null>(null);

  const logout = async (a: StoredAccount) => {
    await tokens.remove(a.id).catch(() => {});
    dropSession(a.id);
    queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith(a.id) });
    remove(a.id);
    setConfirm(null);
    if (useAccounts.getState().accounts.length === 0) router.replace('/welcome' as Href);
  };

  return (
    <Screen title={t('accounts.title')} back>
      <View style={{ paddingHorizontal: 16, gap: 12 }}>
        {accounts.map((a) => {
          const active = a.id === activeId;
          return (
            <Card
              key={a.id}
              color={active ? c.primaryContainer : c.surfaceContainer}
              radius={active ? 36 : 28}
              onPress={() => {
                setActive(a.id);
                snack(t('accounts.switched', { name: a.displayName }));
              }}
              style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Avatar url={avatarOf(a)} name={a.displayName} size={56} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="titleMediumEmph" color={active ? 'onPrimaryContainer' : 'onSurface'} numberOfLines={1}>
                    {a.displayName}
                  </Text>
                  <Text variant="bodySmall" color={active ? 'onPrimaryContainer' : 'onSurfaceVariant'} numberOfLines={2}>
                    {[a.kind === 7 ? t('auth.kind.parent') : t('auth.kind.student'), a.className, a.school].filter(Boolean).join(' · ')}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                    {active ? <Tag label={t('accounts.active')} bg={c.primary} fg={c.onPrimary} icon="check" /> : null}
                    {a.needsRelogin ? <Tag label={t('auth.error.relogin')} bg={c.errorContainer} fg={c.onErrorContainer} icon="alert" /> : null}
                  </View>
                </View>
                <IconButton icon="logout" onPress={() => setConfirm(a)} accessibilityLabel={t('accounts.logout')} />
              </View>
              {a.children.length > 1 ? (
                <View style={{ gap: 6 }}>
                  <Text variant="labelMedium" color={active ? 'onPrimaryContainer' : 'onSurfaceVariant'}>
                    {t('auth.childPick')}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {a.children.map((ch, i) => (
                      <Chip
                        key={i}
                        label={`${ch.name}${ch.className ? ` · ${ch.className}` : ''}`}
                        selected={a.childIndex === i}
                        onPress={() => {
                          setActive(a.id);
                          selectChild(a.id, i).catch((e) => snack(String(e)));
                        }}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </Card>
          );
        })}
        <Button label={t('accounts.add')} icon="account-plus-outline" variant="tonal" size="m" full onPress={() => router.push('/(auth)/method')} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 8 }}>
          <Icon name="shield-lock-outline" size={18} />
          <Text variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
            {t('auth.webHelp')}
          </Text>
        </View>
      </View>
      <Dialog
        visible={!!confirm}
        onDismiss={() => setConfirm(null)}
        icon="logout"
        title={t('accounts.logout')}
        actions={
          <>
            <Button label={t('common.cancel')} variant="text" onPress={() => setConfirm(null)} />
            <Button label={t('accounts.logout')} variant="error" onPress={() => confirm && logout(confirm)} />
          </>
        }>
        <Text variant="bodyMedium" color="onSurfaceVariant" center>
          {t('accounts.logoutConfirm')}
        </Text>
      </Dialog>
    </Screen>
  );
}
