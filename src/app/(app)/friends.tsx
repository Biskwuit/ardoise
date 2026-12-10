import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, View } from 'react-native';

import { NItem, NList, NText } from '@/components/ui/List';
import { Button, Icon, IconButton, type IconName, Screen, snack, Switch, TextField } from '@/components/m3';
import { useI18n } from '@/i18n';
import { fmt, fmtDay } from '@/lib/dates';
import {
  acceptRequest,
  addFriend,
  disableFriends,
  enableFriends,
  FriendError,
  ignoreRequest,
  ranking,
  removeFriend,
  sharedLunches,
  syncFriends,
  updateProfile,
  useFriendsAccount,
  type Share as ShareOpts,
} from '@/lib/friends';
import { friendCode } from '@/lib/friends/protocol';
import { formatNum } from '@/lib/grades';
import { useActiveAccount } from '@/store/accounts';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

const GOLD = '#E0A100';
const EMOJIS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦉', '🐧', '🐝', '🦄', '🐢', '🐬', '🐺'];

function ShareToggles({ value, onChange }: { value: ShareOpts; onChange: (v: ShareOpts) => void }) {
  const { t } = useI18n();
  const row = (k: keyof ShareOpts, icon: IconName, label: string, sub: string) => (
    <NItem key={k} leading={<Icon name={icon} size={22} />} trailing={<Switch value={!!value[k]} onValueChange={(v) => onChange({ ...value, [k]: v })} />}>
      <NText heading="h4">{label}</NText>
      <NText heading="p2" style={{ fontSize: 14 }}>
        {sub}
      </NText>
    </NItem>
  );
  return (
    <NList header={t('friends.shareTitle')} footer={t('friends.privacy')}>
      {row('avg', 'chart-box', t('friends.shareAvg'), t('friends.shareAvgSub'))}
      {row('best', 'star-outline', t('friends.shareBest'), t('friends.shareBestSub'))}
      {row('lunch', 'silverware-fork-knife', t('friends.shareLunch'), t('friends.shareLunchSub'))}
      {row('timetable', 'calendar-blank', t('friends.shareTt'), t('friends.shareTtSub'))}
    </NList>
  );
}

function EmojiPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {EMOJIS.map((e) => (
        <Pressable key={e} onPress={() => onChange(e)} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: e === value ? withAlpha(c.primary, 0.2) : c.surfaceContainerHighest }}>
          <NText style={{ fontSize: 22, lineHeight: 28 }}>{e}</NText>
        </Pressable>
      ))}
    </View>
  );
}

function Setup({ accountId, defaultName }: { accountId: string; defaultName: string }) {
  const { t } = useI18n();
  const [name, setName] = useState(defaultName);
  const [emoji, setEmoji] = useState('🦊');
  const [share, setShare] = useState<ShareOpts>({ avg: true, best: true, lunch: true, timetable: true });
  const [busy, setBusy] = useState(false);
  return (
    <View>
      <View style={{ paddingHorizontal: 16, gap: 10, marginBottom: 20 }}>
        <NText style={{ fontSize: 44, lineHeight: 52 }}>👑</NText>
        <NText heading="h1">{t('friends.introTitle')}</NText>
        <NText heading="p2">{t('friends.introBody')}</NText>
      </View>
      <NList header={t('friends.profile')}>
        <NItem>
          <View style={{ gap: 12 }}>
            <TextField label={t('friends.name')} value={name} onChangeText={setName} maxLength={30} />
            <EmojiPicker value={emoji} onChange={setEmoji} />
          </View>
        </NItem>
      </NList>
      <ShareToggles value={share} onChange={setShare} />
      <View style={{ paddingHorizontal: 16 }}>
        <Button
          label={t('friends.enable')}
          full
          loading={busy}
          disabled={!name.trim()}
          onPress={async () => {
            setBusy(true);
            try {
              await enableFriends(accountId, name, emoji, share);
            } catch (e) {
              console.warn('[friends]', e instanceof Error ? e.message : String(e));
              snack(t('friends.networkError'));
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
    </View>
  );
}

export default function Friends() {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const account = useActiveAccount();
  const accountId = account?.id ?? '';
  const fa = useFriendsAccount(accountId);
  const [code, setCode] = useState('');
  const [adding, setAdding] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [busyReq, setBusyReq] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const sync = async () => {
    if (!accountId) return;
    setSyncing(true);
    try {
      await syncFriends(accountId);
    } catch (e) {
      console.warn('[friends]', e instanceof Error ? e.message : String(e));
      snack(t('friends.networkError'));
    } finally {
      setSyncing(false);
    }
  };

  // quiet sync when the screen opens (results land in the store)
  useEffect(() => {
    if (accountId && fa.enabled && Date.now() - fa.lastSync > 2 * 60000) syncFriends(accountId).catch(() => {});
    // on open only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fa.enabled]);

  if (!account) return null;
  if (!fa.enabled || !fa.code) {
    return (
      <Screen back title={t('friends.title')}>
        <Setup accountId={accountId} defaultName={account.displayName.split(' ').slice(-1)[0] ?? ''} />
      </Screen>
    );
  }

  const rows = ranking(fa);
  const ranked = rows.filter((r) => r.avg !== undefined);
  const lunches = sharedLunches(fa.mine?.lunch, fa);
  const time = (x: number) => fmt(locale, x, { hour: '2-digit', minute: '2-digit' });

  const add = async () => {
    setAdding(true);
    try {
      await addFriend(accountId, code);
      setCode('');
      snack(t('friends.added'));
    } catch (e) {
      const k = e instanceof FriendError ? e.code : null;
      snack(k === 'invalid' ? t('friends.errInvalid') : k === 'notFound' ? t('friends.errNotFound') : k === 'self' ? t('friends.errSelf') : k === 'already' ? t('friends.errAlready') : t('friends.networkError'));
    } finally {
      setAdding(false);
    }
  };

  const shareCode = () => Share.share({ message: t('friends.shareMessage', { code: fa.code! }) }).catch(() => {});

  return (
    <Screen back title={t('friends.title')} subtitle={fa.lastSync ? t('friends.synced', { time: time(fa.lastSync) }) : undefined} onRefresh={sync} actions={syncing ? <ActivityIndicator style={{ marginHorizontal: 12 }} /> : <IconButton icon="refresh" onPress={sync} />}>
      {/* My code */}
      <View style={{ marginHorizontal: 16, marginBottom: 20, borderRadius: 16, padding: 16, gap: 6, backgroundColor: withAlpha(c.primary, 0.12) }}>
        <NText heading="subtitle2">{t('friends.myCode')}</NText>
        <Pressable
          onPress={async () => {
            await Clipboard.setStringAsync(fa.code!);
            snack(t('friends.copied'));
          }}>
          <NText style={{ fontFamily: 'Fixel-SemiBold', fontSize: 32, lineHeight: 40, letterSpacing: 2 }}>{fa.code}</NText>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <Button label={t('friends.share')} size="s" icon="share-variant" onPress={shareCode} />
          <Button
            label={t('friends.copy')}
            size="s"
            variant="tonal"
            icon="content-copy"
            onPress={async () => {
              await Clipboard.setStringAsync(fa.code!);
              snack(t('friends.copied'));
            }}
          />
        </View>
      </View>

      {/* Requests */}
      {fa.requests.length ? (
        <NList header={t('friends.requests')}>
          {fa.requests.map((r) => (
            <NItem
              key={r.pk}
              leading={<Icon name="account-plus-outline" size={22} />}
              trailing={
                busyReq === r.pk ? (
                  <ActivityIndicator />
                ) : (
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <IconButton icon="close" onPress={() => ignoreRequest(accountId, r.pk)} />
                    <IconButton
                      icon="check"
                      onPress={async () => {
                        setBusyReq(r.pk);
                        try {
                          await acceptRequest(accountId, r);
                        } catch (e) {
                          console.warn('[friends]', e instanceof Error ? e.message : String(e));
                          snack(t('friends.networkError'));
                        } finally {
                          setBusyReq(null);
                        }
                      }}
                    />
                  </View>
                )
              }>
              <NText heading="h4">{r.name}</NText>
              <NText heading="p2" style={{ fontSize: 14 }}>
                {t('friends.wantsToAdd', { code: friendCode(r.pk) })}
              </NText>
            </NItem>
          ))}
        </NList>
      ) : null}

      {/* Add */}
      <NList header={t('friends.add')}>
        <NItem>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <TextField label={t('friends.codePlaceholder')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={14} />
            </View>
            <Button label={t('friends.addBtn')} loading={adding} disabled={code.replace(/[^a-z0-9]/gi, '').length < 10} onPress={add} />
          </View>
        </NItem>
      </NList>

      {/* Ranking */}
      <NList header={t('friends.ranking')} footer={rows.length > 1 ? t('friends.rankingFooter') : t('friends.rankingEmpty')}>
        {rows.map((r) => {
          const rank = r.avg !== undefined ? ranked.indexOf(r) + 1 : null;
          const king = rank === 1 && ranked.length > 1;
          return (
            <NItem
              key={r.pk + r.name}
              onPress={
                r.me
                  ? undefined
                  : () => router.push({ pathname: '/friend-timetable', params: { pk: r.pk } })
              }
              onLongPress={
                r.me
                  ? undefined
                  : () =>
                      Alert.alert(r.name, t('friends.removeConfirm'), [
                        { text: t('common.cancel'), style: 'cancel' },
                        { text: t('friends.remove'), style: 'destructive', onPress: () => removeFriend(accountId, r.pk).catch(() => snack(t('friends.networkError'))) },
                      ])
              }
              leading={
                <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: king ? withAlpha(GOLD, 0.2) : c.surfaceContainerHighest }}>
                  <NText style={{ fontSize: 22, lineHeight: 28 }}>{r.emoji}</NText>
                  {king ? <NText style={{ position: 'absolute', top: -12, fontSize: 18, lineHeight: 22 }}>👑</NText> : null}
                </View>
              }
              trailing={
                r.avg !== undefined ? (
                  <NText style={{ fontFamily: 'Fixel-SemiBold', fontSize: 20 }} color={king ? GOLD : undefined}>
                    {formatNum(r.avg, locale)}
                  </NText>
                ) : null
              }>
              <NText heading="h4" numberOfLines={1}>
                {rank ? `${rank}. ` : ''}
                {r.name}
                {r.me ? ` (${t('friends.you')})` : ''}
              </NText>
              <NText heading="p2" style={{ fontSize: 14 }} numberOfLines={1}>
                {r.pending
                  ? t('friends.pending')
                  : r.avg === undefined
                    ? t('friends.hidden')
                    : r.best
                      ? t('friends.bestLine', { value: formatNum(r.best.value, locale), subject: r.best.subject })
                      : ''}
              </NText>
            </NItem>
          );
        })}
      </NList>

      {/* Shared lunches */}
      {fa.share.lunch ? (
        <NList header={t('friends.lunchTitle')} footer={t('friends.lunchFooter')}>
          {lunches.length ? (
            lunches.map((l) => (
              <NItem key={l.day} leading={<Icon name="silverware-fork-knife" size={22} />}>
                <NText heading="h4" style={{ textTransform: 'capitalize' }}>
                  {fmtDay(locale, l.day)}
                </NText>
                <NText heading="p2" style={{ fontSize: 14 }}>
                  {time(l.s)} – {time(l.e)} · {l.names.join(', ')}
                </NText>
              </NItem>
            ))
          ) : (
            <NItem>
              <NText heading="p2">{t('friends.noLunch')}</NText>
            </NItem>
          )}
        </NList>
      ) : null}

      {/* Settings */}
      <NList header={t('friends.settings')}>
        <NItem leading={<Icon name="account-edit-outline" size={22} />} onPress={() => setEditing(!editing)} chevron>
          <NText heading="h4">
            {fa.emoji} {fa.name}
          </NText>
          <NText heading="p2" style={{ fontSize: 14 }}>
            {t('friends.editProfile')}
          </NText>
        </NItem>
        {editing ? (
          <NItem>
            <View style={{ gap: 12 }}>
              <TextField label={t('friends.name')} defaultValue={fa.name} maxLength={30} onEndEditing={(e) => e.nativeEvent.text.trim() && updateProfile(accountId, { name: e.nativeEvent.text.trim() })} />
              <EmojiPicker value={fa.emoji} onChange={(e) => updateProfile(accountId, { emoji: e })} />
            </View>
          </NItem>
        ) : null}
      </NList>
      <ShareToggles value={fa.share} onChange={(share) => updateProfile(accountId, { share })} />
      <NList>
        <NItem
          leading={<Icon name="logout" size={22} color={c.error} />}
          onPress={() =>
            Alert.alert(t('friends.disable'), t('friends.disableConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('friends.disable'), style: 'destructive', onPress: () => disableFriends(accountId) },
            ])
          }>
          <NText heading="h4" color={c.error}>
            {t('friends.disable')}
          </NText>
        </NItem>
      </NList>
    </Screen>
  );
}
