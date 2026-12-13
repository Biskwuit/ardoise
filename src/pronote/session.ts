import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AccountKind,
  BadCredentialsError,
  RateLimitedError,
  createSessionHandle,
  loginToken,
  RefreshInformation,
  SessionExpiredError,
  SessionHandle,
  startPresenceInterval,
  SuspendedIPError,
  use as selectUserResource,
} from 'pawnote';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { snack } from '@/components/m3';
import { tStatic } from '@/i18n';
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
  // a dead token must not be tried again: each failed try counts as an authentication error,
  // and PRONOTE locks the account's automatic login for a while after a few of them
  if (account.needsRelogin) throw new ReloginRequiredError();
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
    // RateLimitedError here is PRONOTE's "Vous avez dépassé le nombre d'erreurs d'authentification
    // autorisées": the saved token keeps failing (it's single-use; one lost to a crash or a reinstall
    // mid-login is enough). Retrying only extends the lock, so ask for a fresh login instead.
    if (e instanceof BadCredentialsError || e instanceof RateLimitedError) {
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
  // a fresh login worked: whatever pause PRONOTE asked for earlier is over
  usePronoteCooldown.setState({ until: 0, strikes: 0 });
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

// ---- not upsetting PRONOTE ----
// PRONOTE's own web client sends one request at a time; bursts (every screen loading at once,
// retries, pull-to-refresh) get answered "Vous avez dépassé le nombre de requêtes autorisées".
// So: one request at a time per account with a short gap, and when PRONOTE says "slow down",
// no request at all for a while (persisted, so relaunching the app doesn't hammer it again).

const GAP_MS = 250;
const JOB_TIMEOUT_MS = 60_000;
const queues = new Map<string, Promise<unknown>>();
const lastEnd = new Map<string, number>();

/** Until when PRONOTE asked us to stop; `strikes` doubles the pause when it happens again soon after. */
export const usePronoteCooldown = create<{ until: number; strikes: number }>()(
  persist(() => ({ until: 0, strikes: 0 }), { name: 'ardoise-pronote-cooldown-v2', storage: createJSONStorage(() => AsyncStorage) }),
);

/** Thrown without any network call while paused. */
export class CoolingDownError extends Error {
  constructor(public until: number) {
    super(tStatic('pronote.slowDown', { min: Math.max(1, Math.ceil((until - Date.now()) / 60000)) }));
    this.name = 'CoolingDownError';
  }
}

export const isRateLimited = (e: unknown) => e instanceof RateLimitedError || e instanceof SuspendedIPError || e instanceof CoolingDownError;

let lastNotice = 0;
function notice(until: number) {
  if (Date.now() - lastNotice < 30_000) return;
  lastNotice = Date.now();
  snack(new CoolingDownError(until).message);
}

function startCooldown(e: unknown) {
  const { until, strikes } = usePronoteCooldown.getState();
  // hit again within an hour of the last pause: pause longer (5, 10, 20, 40, 60 min)
  const n = Date.now() - until < 60 * 60000 ? strikes + 1 : 1;
  const minutes = e instanceof SuspendedIPError ? 30 : Math.min(60, 5 * 2 ** (n - 1));
  const next = Date.now() + minutes * 60000;
  usePronoteCooldown.setState({ until: next, strikes: n });
  notice(next);
}

async function checkCooldown() {
  if (!usePronoteCooldown.persist.hasHydrated()) await usePronoteCooldown.persist.rehydrate();
  const { until } = usePronoteCooldown.getState();
  if (Date.now() < until) {
    notice(until);
    throw new CoolingDownError(until);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Run jobs for one account one after another, `GAP_MS` apart. */
function serial<T>(accountId: string, job: () => Promise<T>): Promise<T> {
  const prev = queues.get(accountId) ?? Promise.resolve();
  const run = prev.then(async () => {
    const wait = (lastEnd.get(accountId) ?? 0) + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      // a request that never answers must not block the queue forever
      return await Promise.race([job(), sleep(JOB_TIMEOUT_MS).then(() => Promise.reject(new Error('timeout')))]);
    } finally {
      lastEnd.set(accountId, Date.now());
    }
  });
  queues.set(
    accountId,
    run.catch(() => {}),
  );
  return run;
}

/**
 * Run fn with a live session, transparently reconnecting once if it expired.
 * Never call withSession from inside fn: jobs are queued, that would wait on itself.
 */
export async function withSession<T>(accountId: string, fn: (s: SessionHandle) => Promise<T>): Promise<T> {
  await checkCooldown();
  return serial(accountId, async () => {
    await checkCooldown(); // may have started while this job was waiting
    try {
      const session = await getSession(accountId);
      try {
        const out = await fn(session);
        if (usePronoteCooldown.getState().strikes) usePronoteCooldown.setState({ strikes: 0 });
        return out;
      } catch (e) {
        if (!isExpired(e)) throw e;
        sessions.delete(accountId);
        return await fn(await getSession(accountId));
      }
    } catch (e) {
      if (isRateLimited(e) && !(e instanceof CoolingDownError)) {
        sessions.delete(accountId);
        startCooldown(e);
      }
      throw e;
    }
  });
}

/** Switch child on a parent account. */
export async function selectChild(accountId: string, index: number) {
  useAccounts.getState().update(accountId, { childIndex: index });
  const session = await getSession(accountId);
  selectUserResource(session, index);
  useAccounts.getState().update(accountId, describeSession(session));
}
