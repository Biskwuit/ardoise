import * as P from 'pawnote';

import { uuid } from '@/lib/uuid';
import { StoredAccount, useAccounts } from '@/store/accounts';
import { adoptSession, describeSession, persistRefresh } from './session';

/** Device UUID shared by all accounts of this install (PRONOTE ties tokens to it). */
export async function deviceUUID() {
  const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
  let id = await AsyncStorage.getItem('ardoise-device-uuid');
  if (!id) {
    id = `ardoise-${uuid()}`;
    await AsyncStorage.setItem('ardoise-device-uuid', id);
  }
  return id;
}

export async function finalizeLogin(session: P.SessionHandle, refresh: P.RefreshInformation, device: string) {
  // Signing in again to the same account (e.g. after the token expired) reuses it.
  const existing = useAccounts.getState().accounts.find((a) => a.url === refresh.url && a.username.toLowerCase() === refresh.username.toLowerCase());
  const id = existing?.id ?? uuid();
  const account: StoredAccount = {
    id,
    url: refresh.url,
    kind: refresh.kind === P.AccountKind.PARENT ? 7 : 6,
    username: refresh.username,
    deviceUUID: device,
    navigatorIdentifier: refresh.navigatorIdentifier,
    childIndex: existing?.childIndex ?? 0,
    createdAt: existing?.createdAt ?? Date.now(),
    ...describeSession(session),
  };
  useAccounts.getState().add(account);
  await persistRefresh(id, refresh);
  adoptSession(id, session);
  return account;
}

export async function loginWithQr(qrData: string, pin: string) {
  const qr = JSON.parse(qrData);
  const device = await deviceUUID();
  const session = P.createSessionHandle();
  const refresh = await P.loginQrCode(session, { deviceUUID: device, pin, qr });
  return finalizeLogin(session, refresh, device);
}

export async function loginWithWebToken(url: string, kind: 6 | 7, username: string, token: string, device: string) {
  const session = P.createSessionHandle();
  const refresh = await P.loginToken(session, { url, kind, username, token, deviceUUID: device });
  return finalizeLogin(session, refresh, device);
}

export function isPronoteQr(data: string) {
  try {
    const j = JSON.parse(data);
    return typeof j.jeton === 'string' && typeof j.url === 'string';
  } catch {
    return false;
  }
}

/** Normalise a user-typed PRONOTE URL to its base (…/pronote). */
export function normaliseUrl(input: string) {
  let u = input.trim();
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  return P.cleanURL(u);
}

export const checkInstance = (url: string) => P.instance(url);

export const nearbySchools = (latitude: number, longitude: number) => P.geolocation({ latitude, longitude });

export function loginErrorKey(e: unknown) {
  if (e instanceof P.BadCredentialsError) return 'auth.error.credentials' as const;
  if (e instanceof P.SecurityError) return 'auth.error.security' as const;
  if (e instanceof P.SuspendedIPError) return 'auth.error.suspended' as const;
  return null;
}
