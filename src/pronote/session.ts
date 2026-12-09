import {
  AccountKind,
  BadCredentialsError,
  createSessionHandle,
  loginToken,
  RefreshInformation,
  SessionExpiredError,
  SessionHandle,
  startPresenceInterval,
  use as selectUserResource,
} from 'pawnote';

import { StoredAccount, tokens, useAccounts } from '@/store/accounts';

const sessions = new Map<string, Promise<SessionHandle>>();

export class ReloginRequiredError extends Error {
  constructor() {
    super('relogin');
  }
}

/** Account metadata derived from a live session. */
export function describeSession(session: SessionHandle) {
  const r = session.userResource;
  return {
    displayName: r.name,
    className: r.className,
    school: r.establishmentName,
    avatarUrl: r.profilePicture?.url,
    children:
      session.user.resources.length > 1 || session.information.accountKind === AccountKind.PARENT
        ? session.user.resources.map((x) => ({ name: x.name, className: x.className }))
        : [],
  };
}

/** Persist the single-use refresh token returned by every login. */
export async function persistRefresh(accountId: string, refresh: RefreshInformation) {
  await tokens.set(accountId, refresh.token);
  useAccounts.getState().update(accountId, {
    username: refresh.username,
    navigatorIdentifier: refresh.navigatorIdentifier,
    url: refresh.url,
    needsRelogin: false,
  });
}

async function connect(account: StoredAccount): Promise<SessionHandle> {
  const token = await tokens.get(account.id);
  if (!token) throw new ReloginRequiredError();
  const session = createSessionHandle();
  let refresh: RefreshInformation;
  try {
    refresh = await loginToken(session, {
      url: account.url,
      kind: account.kind,
      username: account.username,
      token,
      deviceUUID: account.deviceUUID,
      navigatorIdentifier: account.navigatorIdentifier,
    });
  } catch (e) {
    if (e instanceof BadCredentialsError) {
      useAccounts.getState().update(account.id, { needsRelogin: true });
      throw new ReloginRequiredError();
    }
    throw e;
  }
  await persistRefresh(account.id, refresh);
  if (account.childIndex > 0 && session.user.resources[account.childIndex]) {
    selectUserResource(session, account.childIndex);
  }
  useAccounts.getState().update(account.id, describeSession(session));
  startPresenceInterval(session);
  return session;
}

export function getSession(accountId: string): Promise<SessionHandle> {
  let p = sessions.get(accountId);
  if (!p) {
    const account = useAccounts.getState().accounts.find((a) => a.id === accountId);
    if (!account) return Promise.reject(new Error('Unknown account'));
    p = connect(account);
    sessions.set(accountId, p);
    p.catch(() => sessions.delete(accountId));
  }
  return p;
}

/** Register an already-authenticated session (right after login). */
export function adoptSession(accountId: string, session: SessionHandle) {
  sessions.set(accountId, Promise.resolve(session));
  startPresenceInterval(session);
}

export function dropSession(accountId: string) {
  sessions.delete(accountId);
}

function isExpired(e: unknown) {
  if (e instanceof SessionExpiredError) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /expir|session|reconnect/i.test(msg);
}

/** Run fn with a live session, transparently reconnecting once if it expired. */
export async function withSession<T>(accountId: string, fn: (s: SessionHandle) => Promise<T>): Promise<T> {
  const session = await getSession(accountId);
  try {
    return await fn(session);
  } catch (e) {
    if (!isExpired(e)) throw e;
    sessions.delete(accountId);
    return fn(await getSession(accountId));
  }
}

/** Switch child on a parent account. */
export async function selectChild(accountId: string, index: number) {
  useAccounts.getState().update(accountId, { childIndex: index });
  const session = await getSession(accountId);
  selectUserResource(session, index);
  useAccounts.getState().update(accountId, describeSession(session));
}
