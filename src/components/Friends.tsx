/** Friends features embedded in the main tabs (home, timetable, grades). */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { NItem, NList, NText } from '@/components/ui/List';
import { Icon, IconButton, snack } from '@/components/m3';
import { useI18n } from '@/i18n';
import { acceptRequest, friendCode, ignoreRequest, ranking, useFriendsAccount, useTtWho } from '@/lib/friends';
import { formatNum } from '@/lib/grades';
import { useActiveAccount } from '@/store/accounts';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

export const GOLD = '#E0A100';

/** Home: "Léa t'a ajouté" with accept / ignore. */
export function FriendRequestsBanner() {
  const { t } = useI18n();
  const { c } = useTheme();
  const account = useActiveAccount();
  const fa = useFriendsAccount(account?.id);
  const [busy, setBusy] = useState<string | null>(null);
  if (!account || !fa.enabled || !fa.requests.length) return null;
  return (
    <NList header={t('friends.requests')}>
      {fa.requests.map((r) => (
        <NItem
          key={r.pk}
          leading={<Icon name="account-plus-outline" size={22} color={c.onSurface} />}
          trailing={
            busy === r.pk ? (
              <ActivityIndicator />
            ) : (
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <IconButton icon="close" onPress={() => ignoreRequest(account.id, r.pk)} />
                <IconButton
                  icon="check"
                  onPress={async () => {
                    setBusy(r.pk);
                    try {
                      await acceptRequest(account.id, r);
                      snack(t('friends.added'));
                    } catch (e) {
                      console.warn('[friends]', e instanceof Error ? e.message : String(e));
                      snack(t('friends.networkError'));
                    } finally {
                      setBusy(null);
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
  );
}

/** Grades: ranking with the crown, or an invitation to set friends up. */
export function FriendsBoard() {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const account = useActiveAccount();
  const fa = useFriendsAccount(account?.id);
  const manage = () => router.push('/friends');

  if (!fa.enabled) {
    return (
      <NList style={{ marginTop: 20 }}>
        <NItem leading={<NText style={{ fontSize: 26, lineHeight: 32 }}>👑</NText>} onPress={manage} chevron>
          <NText heading="h4">{t('friends.boardInvite')}</NText>
          <NText heading="p2" style={{ fontSize: 14 }}>
            {t('friends.boardInviteSub')}
          </NText>
        </NItem>
      </NList>
    );
  }

  const rows = ranking(fa);
  const ranked = rows.filter((r) => r.avg !== undefined);
  return (
    <NList header={t('friends.ranking')} style={{ marginTop: 20 }}>
      {rows.map((r) => {
        const rank = r.avg !== undefined ? ranked.indexOf(r) + 1 : null;
        const king = rank === 1 && ranked.length > 1;
        return (
          <NItem
            key={r.pk}
            onPress={
              r.me || r.pending
                ? undefined
                : () => {
                    useTtWho.getState().set(r.pk);
                    router.navigate('/timetable');
                  }
            }
            leading={
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: king ? withAlpha(GOLD, 0.2) : c.surfaceContainerHighest }}>
                <NText style={{ fontSize: 20, lineHeight: 26 }}>{r.emoji}</NText>
                {king ? <NText style={{ position: 'absolute', top: -12, fontSize: 17, lineHeight: 21 }}>👑</NText> : null}
              </View>
            }
            trailing={
              r.avg !== undefined ? (
                <NText style={{ fontFamily: 'Fixel-SemiBold', fontSize: 19 }} color={king ? GOLD : undefined}>
                  {formatNum(r.avg, locale)}
                </NText>
              ) : null
            }>
            <NText heading="h4" numberOfLines={1}>
              {rank ? `${rank}. ` : ''}
              {r.name}
              {r.me ? ` (${t('friends.you')})` : ''}
            </NText>
            {r.pending || r.avg === undefined || r.best ? (
              <NText heading="p2" style={{ fontSize: 14 }} numberOfLines={1}>
                {r.pending ? t('friends.pending') : r.avg === undefined ? t('friends.hidden') : t('friends.bestLine', { value: formatNum(r.best!.value, locale), subject: r.best!.subject })}
              </NText>
            ) : null}
          </NItem>
        );
      })}
      <NItem leading={<Icon name="account-plus-outline" size={22} color={c.primary} />} onPress={manage} chevron>
        <NText heading="h4" color={c.primary}>
          {rows.length > 1 ? t('friends.manage') : t('friends.addFirst')}
        </NText>
      </NItem>
    </NList>
  );
}

/** Timetable: pick whose timetable to show (me or a friend sharing theirs). */
export function WhoPicker({ color }: { color: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const account = useActiveAccount();
  const fa = useFriendsAccount(account?.id);
  const who = useTtWho((s) => s.pk);
  const set = useTtWho((s) => s.set);
  const sharing = fa.enabled ? fa.friends.filter((f) => fa.snaps[f.pk]?.tt && !fa.snaps[f.pk]?.removed) : [];
  if (!sharing.length) return null;
  const chip = (key: string, pk: string | null, emoji: string, label: string) => {
    const sel = who === pk;
    return (
      <Pressable
        key={key}
        onPress={() => set(pk)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: sel ? color : c.surfaceContainerLow }}>
        <NText style={{ fontSize: 16, lineHeight: 20 }}>{emoji}</NText>
        <NText heading="b" color={sel ? '#FFFFFF' : undefined} style={{ fontSize: 14 }}>
          {label}
        </NText>
      </Pressable>
    );
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {chip('me', null, fa.enabled ? fa.emoji : '🙂', t('friends.me'))}
      {sharing.map((f) => chip(f.pk, f.pk, fa.snaps[f.pk]?.emoji ?? '👤', fa.snaps[f.pk]?.name || f.name))}
    </ScrollView>
  );
}
