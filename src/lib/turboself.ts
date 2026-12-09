/**
 * Turboself (school canteen) through turboself-api (GPL-3.0, unofficial).
 * The e-mail is stored on the account, the password in SecureStore; a client is
 * created once per app session and re-created if its token stops working.
 */
import * as SecureStore from 'expo-secure-store';
import { authenticateWithCredentials, type Client } from 'turboself-api';

import { useAccounts } from '@/store/accounts';

const pwKey = (accountId: string) => `ardoise-turboself-${accountId}`;
const clients = new Map<string, Promise<Client>>();

export class TurboselfNotLinked extends Error {
  constructor() {
    super('turboself-not-linked');
  }
}

export type TsHost = {
  name: string;
  division: string;
  mode: 'Argent' | 'Forfait';
  lunchPrice: number;
  cardNumber: number;
  canPay: boolean;
  canBook: boolean;
  bookWithNegativeBalance: boolean;
  establishment?: string;
};
export type TsBalance = { id: number; label: string; amount: number; estimatedAmount: number; estimatedDate: number };
export type TsHistory = { id: number; date: number; label: string; amount: number };
export type TsDay = { id: string; dayNumber: number; date: number; booked: boolean; canBook: boolean; message: string; reservations: number };
export type TsWeek = { id: string; week: number; from: number; to: number; terminal: string; prices: { name: string; price: number }[]; days: TsDay[] };

async function login(email: string, password: string) {
  return authenticateWithCredentials(email, password, true, false);
}

/** Validates the credentials against Turboself, then saves them for this PRONOTE account. */
export async function linkTurboself(accountId: string, email: string, password: string) {
  const client = await login(email.trim(), password);
  await SecureStore.setItemAsync(pwKey(accountId), password);
  useAccounts.getState().update(accountId, { turboselfEmail: email.trim() });
  clients.set(accountId, Promise.resolve(client));
}

export async function unlinkTurboself(accountId: string) {
  clients.delete(accountId);
  await SecureStore.deleteItemAsync(pwKey(accountId)).catch(() => {});
  useAccounts.getState().update(accountId, { turboselfEmail: undefined });
}

function getClient(accountId: string) {
  let p = clients.get(accountId);
  if (!p) {
    p = (async () => {
      const email = useAccounts.getState().accounts.find((a) => a.id === accountId)?.turboselfEmail;
      const password = await SecureStore.getItemAsync(pwKey(accountId));
      if (!email || !password) throw new TurboselfNotLinked();
      return login(email, password);
    })();
    p.catch(() => clients.delete(accountId));
    clients.set(accountId, p);
  }
  return p;
}

/** Runs fn with a client; on failure, logs in again once (expired token). */
export async function withTurboself<T>(accountId: string, fn: (c: Client) => Promise<T>): Promise<T> {
  const c = await getClient(accountId);
  try {
    return await fn(c);
  } catch (e) {
    if (e instanceof TurboselfNotLinked) throw e;
    clients.delete(accountId);
    return fn(await getClient(accountId));
  }
}

const ms = (d: Date | string | number) => new Date(d).getTime();

export async function fetchHost(c: Client): Promise<TsHost> {
  const h = c.host ?? (await c.getHost());
  return {
    name: `${h.firstName} ${h.lastName}`.trim(),
    division: h.division,
    mode: h.mode,
    lunchPrice: h.lunchPrice,
    cardNumber: h.cardNumber,
    canPay: !!h.permissions?.payment,
    canBook: !!h.permissions?.reservation,
    bookWithNegativeBalance: !!h.permissions?.bookWithNegativeBalance,
    establishment: c.establishment?.name,
  };
}

export async function fetchBalances(c: Client): Promise<TsBalance[]> {
  return (await c.getBalances()).map((b) => ({ id: b.id, label: b.label, amount: b.amount, estimatedAmount: b.estimatedAmount, estimatedDate: ms(b.estimatedDate) }));
}

export async function fetchHistory(c: Client): Promise<TsHistory[]> {
  return (await c.getHistory()).map((h) => ({ id: h.id, date: ms(h.date), label: h.label, amount: h.amount })).sort((a, b) => b.date - a.date);
}

/** ISO-8601 week number, what Turboself's ?num= expects. */
export function isoWeek(d: Date | number) {
  const t = new Date(d);
  t.setHours(0, 0, 0, 0);
  t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7));
  const w1 = new Date(t.getFullYear(), 0, 4);
  return 1 + Math.round(((t.getTime() - w1.getTime()) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
}

/** Turboself amounts are in cents. */
export const euros = (cents: number, locale: string) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format((cents ?? 0) / 100);

export async function fetchBookings(c: Client, week: number): Promise<TsWeek[]> {
  let raw;
  try {
    raw = await c.getBookings(week);
  } catch (e) {
    // the library throws when the canteen has nothing to book that week
    if (e instanceof Error && /No booking found/i.test(e.message)) return [];
    throw e;
  }
  // the API falls back to the current week when the requested one has nothing to book: drop those
  return raw.filter((b) => b.week === week).map((b) => ({
    id: b.id,
    week: b.week,
    from: ms(b.from),
    to: ms(b.to),
    terminal: b.terminal?.name ?? '',
    prices: (b.terminal?.prices ?? []).map((p) => ({ name: p.name, price: p.price })),
    days: b.days.map((d) => ({ id: d.id, dayNumber: d.dayNumber, date: ms(d.date), booked: d.booked, canBook: d.canBook, message: d.message, reservations: d.reservations })),
  }));
}

export async function setBooking(c: Client, bookId: string, dayNumber: number, booked: boolean) {
  const d = await c.bookMeal(bookId, dayNumber, booked ? 1 : 0);
  return d.booked;
}

/** Starts a top-up (amount in euros, sent in cents); returns the Turboself payment page URL. */
export async function startPayment(c: Client, amountEuros: number) {
  const p = await c.initPayment(Math.round(amountEuros * 100));
  if (!p.url) throw new Error('no-url');
  return p.url;
}
