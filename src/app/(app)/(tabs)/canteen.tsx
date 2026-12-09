import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { openUrl } from '@/components/Attachments';
import { NItem, NList, NText } from '@/components/ui/List';
import { Button, Chip, ErrorState, Icon, IconButton, Screen, snack, Switch, TextField } from '@/components/m3';
import { useI18n } from '@/i18n';
import { addDays, fmt, startOfWeek } from '@/lib/dates';
import {
  euros,
  fetchBalances,
  fetchBookings,
  fetchHistory,
  fetchHost,
  isoWeek,
  linkTurboself,
  setBooking,
  startPayment,
  type TsDay,
  type TsWeek,
  unlinkTurboself,
  withTurboself,
} from '@/lib/turboself';
import { useAccounts, useActiveAccount } from '@/store/accounts';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';

const ORANGE = '#C8641E';

function LoginForm({ accountId }: { accountId: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await linkTurboself(accountId, email, password);
    } catch {
      setError(t('ts.loginError'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ padding: 16, gap: 14 }}>
      <View style={{ width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(ORANGE, 0.15) }}>
        <Icon name="silverware-fork-knife" size={30} color={ORANGE} />
      </View>
      <NText heading="h1">{t('ts.loginTitle')}</NText>
      <NText heading="p2">{t('ts.loginBody')}</NText>
      <TextField label={t('ts.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" icon="email-outline" />
      <TextField label={t('ts.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" icon="lock-outline" error={error ?? undefined} />
      <Button label={t('ts.login')} size="m" full loading={busy} disabled={!email.trim() || !password} onPress={submit} />
      <NText heading="subtitle2" style={{ color: c.onSurfaceVariant }}>
        {t('ts.disclaimer')}
      </NText>
    </View>
  );
}

function DayRow({ d, week, onToggle, pending }: { d: TsDay; week: TsWeek; onToggle: (d: TsDay, w: TsWeek) => void; pending: boolean }) {
  const { locale } = useI18n();
  return (
    <NItem
      trailing={<Switch value={d.booked} disabled={!d.canBook || pending} onValueChange={() => onToggle(d, week)} />}
      style={{ opacity: d.canBook || d.booked ? 1 : 0.55 }}>
      <NText heading="h4" style={{ textTransform: 'capitalize' }}>
        {fmt(locale, d.date, { weekday: 'long', day: 'numeric', month: 'long' })}
      </NText>
      {d.message ? (
        <NText heading="p2" style={{ fontSize: 14 }}>
          {d.message}
        </NText>
      ) : null}
    </NItem>
  );
}

function Linked({ accountId }: { accountId: string }) {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const qc = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(Date.now()));
  const card = useAccounts((st) => st.accounts.find((a) => a.id === accountId)?.canteenCard);
  const [paying, setPaying] = useState<number | null>(null);
  const week = isoWeek(weekStart);
  const key = (...k: unknown[]) => ['ts', accountId, ...k];

  const host = useQuery({ queryKey: key('host'), queryFn: () => withTurboself(accountId, fetchHost) });
  const balances = useQuery({ queryKey: key('balances'), queryFn: () => withTurboself(accountId, fetchBalances) });
  const history = useQuery({ queryKey: key('history'), queryFn: () => withTurboself(accountId, fetchHistory) });
  const bookings = useQuery({ queryKey: key('week', week), queryFn: () => withTurboself(accountId, (cl) => fetchBookings(cl, week)) });

  const weekKey = key('week', week);
  const setDay = (d: TsDay, booked: boolean) =>
    qc.setQueryData<TsWeek[]>(weekKey, (old) => old?.map((w) => ({ ...w, days: w.days.map((x) => (x.id === d.id && x.dayNumber === d.dayNumber ? { ...x, booked } : x)) })));
  const book = useMutation({
    // `target` is captured at tap time; the server's reply to this call can be stale, so we don't trust it for the UI
    mutationFn: ({ d, w, target }: { d: TsDay; w: TsWeek; target: boolean }) => withTurboself(accountId, (cl) => setBooking(cl, w.id, d.dayNumber, target)),
    onMutate: async ({ d, target }) => {
      await qc.cancelQueries({ queryKey: weekKey });
      setDay(d, target);
    },
    onSuccess: (_r, { target }) => snack(target ? t('ts.booked') : t('ts.unbooked')),
    onError: (_e, { d }) => {
      setDay(d, d.booked);
      snack(t('ts.bookError'));
    },
    onSettled: () => {
      // re-read the real state from Turboself
      qc.invalidateQueries({ queryKey: weekKey });
      qc.invalidateQueries({ queryKey: key('balances') });
    },
  });

  const pay = async (amount: number) => {
    setPaying(amount);
    try {
      const url = await withTurboself(accountId, (cl) => startPayment(cl, amount));
      await openUrl(url);
      qc.invalidateQueries({ queryKey: key('balances') });
      qc.invalidateQueries({ queryKey: key('history') });
    } catch {
      snack(t('ts.payError'));
    } finally {
      setPaying(null);
    }
  };

  const refresh = () => qc.invalidateQueries({ queryKey: ['ts', accountId] });
  const main = balances.data?.[0];
  const h = host.data;

  if (host.isError && !host.data) return <ErrorState error={host.error} onRetry={refresh} />;

  return (
    <View>
      {/* Balance card */}
      <View style={{ marginHorizontal: 16, marginTop: 4, marginBottom: 20, borderRadius: 14, overflow: 'hidden', backgroundColor: ORANGE }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#00000018' }}>
          <Icon name="wallet-outline" size={20} color="#FFFFFF" />
          <NText heading="h4" color="#FFFFFF" style={{ flex: 1 }} numberOfLines={1}>
            {main?.label || t('ts.balance')}
          </NText>
          {h ? (
            <NText heading="b" color="#ffffffcc" style={{ fontSize: 14 }}>
              {h.mode === 'Forfait' ? t('ts.modePackage') : t('ts.modeMoney')}
            </NText>
          ) : null}
        </View>
        <View style={{ padding: 16, gap: 4 }}>
          {balances.isLoading && !balances.data ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <NText style={{ fontFamily: 'Fixel-SemiBold', fontSize: 40, lineHeight: 46 }} color="#FFFFFF">
                {main ? euros(main.amount, locale) : '—'}
              </NText>
              {main && main.estimatedAmount !== main.amount ? (
                <NText heading="b" color="#ffffffcc" style={{ fontSize: 15 }}>
                  {t('ts.estimated', { amount: euros(main.estimatedAmount, locale), date: fmt(locale, main.estimatedDate, { day: 'numeric', month: 'long' }) })}
                </NText>
              ) : null}
              {h?.lunchPrice ? (
                <NText heading="b" color="#ffffffcc" style={{ fontSize: 15 }}>
                  {t('ts.lunchPrice', { price: euros(h.lunchPrice, locale) })}
                </NText>
              ) : null}
            </>
          )}
        </View>
      </View>

      {/* Card: scanned physical card (any symbology) or the Turboself number as a QR code */}
      <NList header={t('ts.card')} footer={card ? undefined : t('ts.scanFooter')}>
        {card || h?.cardNumber ? (
          <NItem
            leading={<Icon name="qrcode" size={22} color={c.onSurface} />}
            onPress={() => router.push({ pathname: '/canteen-card', params: card ? {} : { fallback: String(h?.cardNumber ?? '') } })}
            chevron>
            <NText heading="h4">{t('ts.showCard')}</NText>
            <NText heading="p2" style={{ fontSize: 14 }}>
              {card ? `${card.data} · ${card.type.toUpperCase()}` : `N° ${h?.cardNumber} · ${t('ts.turboselfNumber')}`}
            </NText>
          </NItem>
        ) : null}
        <NItem leading={<Icon name="camera-outline" size={22} color={c.onSurface} />} onPress={() => router.push('/canteen-scan')} chevron>
          <NText heading="h4">{card ? t('ts.rescanCard') : t('ts.scanCard')}</NText>
        </NItem>
        {card ? (
          <NItem leading={<Icon name="close-circle-outline" size={22} color={c.onSurface} />} onPress={() => useAccounts.getState().update(accountId, { canteenCard: undefined })}>
            <NText heading="h4">{t('ts.removeCard')}</NText>
          </NItem>
        ) : null}
      </NList>

      {/* Top-up */}
      {h?.canPay ? (
        <NList header={t('ts.topUp')} footer={t('ts.topUpFooter')}>
          <NItem>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[10, 20, 30, 50].map((a) => (
                <Chip key={a} label={paying === a ? '…' : euros(a * 100, locale)} onPress={() => !paying && pay(a)} />
              ))}
            </View>
          </NItem>
        </NList>
      ) : null}

      {/* Bookings */}
      {!h || h.canBook ? (
        <NList
          header={
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <NText heading="subtitle3" style={{ flex: 1, marginLeft: 16 }}>
                {t('ts.bookings')} · {fmt(locale, weekStart, { day: 'numeric', month: 'short' })} – {fmt(locale, addDays(weekStart, 6), { day: 'numeric', month: 'short' })}
              </NText>
              <IconButton icon="chevron-left" onPress={() => setWeekStart(addDays(weekStart, -7))} />
              <IconButton icon="chevron-right" onPress={() => setWeekStart(addDays(weekStart, 7))} />
            </View>
          }>
          {bookings.isLoading && !bookings.data ? (
            <NItem>
              <ActivityIndicator />
            </NItem>
          ) : bookings.isError && !bookings.data ? (
            <NItem onPress={() => bookings.refetch()}>
              <NText heading="p2">{t('ts.bookingsError')}</NText>
            </NItem>
          ) : !bookings.data?.length || !bookings.data.some((w) => w.days.length) ? (
            <NItem>
              <NText heading="p2">{t('ts.noBookings')}</NText>
            </NItem>
          ) : (
            bookings.data.flatMap((w) =>
              w.days.map((d) => (
                <DayRow key={`${w.id}-${d.dayNumber}`} d={d} week={w} pending={book.isPending && book.variables?.d.id === d.id && book.variables?.d.dayNumber === d.dayNumber} onToggle={(dd, ww) => book.mutate({ d: dd, w: ww, target: !dd.booked })} />
              )),
            )
          )}
        </NList>
      ) : null}

      {/* History */}
      <NList header={t('ts.history')}>
        {history.isLoading && !history.data ? (
          <NItem>
            <ActivityIndicator />
          </NItem>
        ) : !history.data?.length ? (
          <NItem>
            <NText heading="p2">{t('ts.noHistory')}</NText>
          </NItem>
        ) : (
          history.data.slice(0, 30).map((e) => (
            <NItem
              key={e.id}
              leading={<Icon name={e.amount >= 0 ? 'plus' : 'silverware-fork-knife'} size={20} color={e.amount >= 0 ? '#159C5E' : c.onSurface} />}
              trailing={
                <NText heading="b" color={e.amount >= 0 ? '#159C5E' : undefined}>
                  {e.amount > 0 ? '+' : ''}
                  {euros(e.amount, locale)}
                </NText>
              }>
              <NText heading="h4" numberOfLines={1}>
                {e.label}
              </NText>
              <NText heading="p2" style={{ fontSize: 14 }}>
                {fmt(locale, e.date, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </NText>
            </NItem>
          ))
        )}
      </NList>

      <NList>
        <NItem leading={<Icon name="logout" size={22} color={c.error} />} onPress={() => unlinkTurboself(accountId).then(() => qc.removeQueries({ queryKey: ['ts', accountId] }))}>
          <NText heading="h4" color={c.error}>
            {t('ts.logout')}
          </NText>
          {h ? <NText heading="p2" style={{ fontSize: 14 }}>{[h.name, h.establishment].filter(Boolean).join(' · ')}</NText> : null}
        </NItem>
      </NList>
    </View>
  );
}

export default function Canteen() {
  const { t } = useI18n();
  const account = useActiveAccount();
  const qc = useQueryClient();
  const linked = !!account?.turboselfEmail;
  return (
    <Screen
      inTabs
      title={t('ts.title')}
      subtitle={linked ? account?.turboselfEmail : undefined}
      onRefresh={linked && account ? () => qc.invalidateQueries({ queryKey: ['ts', account.id] }) : undefined}>
      {!account ? null : linked ? <Linked accountId={account.id} /> : <LoginForm accountId={account.id} />}
    </Screen>
  );
}
