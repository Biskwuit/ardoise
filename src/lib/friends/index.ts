/**
 * App side of the friends feature: identity storage, sync with friends, ranking and shared timetables.
 * Protocol and privacy model: see ./protocol.ts.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import * as api from '@/pronote/api';
import { withSession } from '@/pronote/session';
import type { LessonItem } from '@/pronote/types';
import { useAccounts } from '@/store/accounts';
import { addDays, startOfDay, startOfWeek } from '../dates';
import { computeAverages, isNumeric, on20 } from '../grades';
import { FriendsNet, friendCode, newIdentity, parseCode, type Identity, type Snapshot, type TtLesson } from './protocol';

export { friendCode, parseCode, type Snapshot, type TtLesson } from './protocol';

export type Share = { avg: boolean; best: boolean; lunch?: boolean; timetable?: boolean };
export type Friend = { pk: string; code: string; name: string; addedAt: number };
export type Request = { pk: string; name: string; at: number };
export type FriendsAccount = {
  enabled: boolean;
  name: string;
  emoji: string;
  share: Share;
  friends: Friend[];
  snaps: Record<string, Snapshot & { fetchedAt: number }>;
  requests: Request[];
  ignored: string[];
  mine?: Snapshot;
  code?: string;
  lastSync: number;
  lastAnnounce: number;
};

const empty = (): FriendsAccount => ({
  enabled: false,
  name: '',
  emoji: '🦊',
  share: { avg: true, best: true, timetable: true },
  friends: [],
  snaps: {},
  requests: [],
  ignored: [],
  lastSync: 0,
  lastAnnounce: 0,
});

type State = {
  byAccount: Record<string, FriendsAccount>;
  patch: (accountId: string, p: Partial<FriendsAccount>) => void;
  reset: (accountId: string) => void;
};

export const useFriends = create<State>()(
  persist(
    (set) => ({
      byAccount: {},
      patch: (id, p) => set((s) => ({ byAccount: { ...s.byAccount, [id]: { ...(s.byAccount[id] ?? empty()), ...p } } })),
      reset: (id) =>
        set((s) => {
          const next = { ...s.byAccount };
          delete next[id];
          return { byAccount: next };
        }),
    }),
    { name: 'ardoise-friends', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Whose timetable the Timetable tab shows: null = mine, else a friend's pubkey. */
export const useTtWho = create<{ pk: string | null; set: (pk: string | null) => void }>((set) => ({ pk: null, set: (pk) => set({ pk }) }));

export const friendsOf = (accountId?: string | null) => (accountId ? useFriends.getState().byAccount[accountId] : undefined) ?? empty();
export const useFriendsAccount = (accountId?: string | null) => useFriends((s) => (accountId ? s.byAccount[accountId] : undefined)) ?? EMPTY;
const EMPTY = empty();

// ---- identity (secret key stays in the keystore) ----

const idKey = (accountId: string) => `ardoise-friends-${accountId}`;

async function loadIdentity(accountId: string): Promise<Identity | null> {
  const raw = await SecureStore.getItemAsync(idKey(accountId));
  return raw ? (JSON.parse(raw) as Identity) : null;
}

async function identity(accountId: string): Promise<Identity> {
  const id = await loadIdentity(accountId);
  if (!id) throw new Error('friends not enabled');
  return id;
}

/** One pool per sync, closed afterwards (sockets don't survive backgrounding anyway). */
async function withNet<T>(fn: (net: FriendsNet) => Promise<T>) {
  const net = new FriendsNet();
  try {
    return await fn(net);
  } finally {
    net.close();
  }
}

// ---- ranking ----

export type RankRow = { pk: string; me: boolean; name: string; emoji: string; avg?: number; best?: Snapshot['best']; updated?: number; pending: boolean };

export function ranking(fa: FriendsAccount): RankRow[] {
  const rows: RankRow[] = [
    { pk: 'me', me: true, name: fa.name, emoji: fa.emoji, avg: fa.mine?.avg, best: fa.mine?.best, updated: fa.mine?.updated, pending: false },
    ...fa.friends.map((f) => {
      const s = fa.snaps[f.pk];
      const live = s && !s.removed ? s : undefined;
      return { pk: f.pk, me: false, name: live?.name || f.name, emoji: live?.emoji ?? '👤', avg: live?.avg, best: live?.best, updated: live?.updated, pending: !live };
    }),
  ];
  return rows.sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || Number(a.pending) - Number(b.pending));
}

// ---- my snapshot ----

const toTt = (l: LessonItem): TtLesson => ({
  s: l.start,
  e: l.end,
  n: (l.subject?.name ?? l.title).slice(0, 60),
  ...(l.rooms.length ? { r: l.rooms.join(', ').slice(0, 40) } : {}),
  ...(l.teachers.length ? { t: l.teachers.slice(0, 4).map((x) => x.slice(0, 40)) } : {}),
  ...(l.groups.length ? { g: l.groups.slice(0, 4).map((x) => x.slice(0, 40)) } : {}),
  ...(l.canceled ? { c: 1 as const } : {}),
  ...(l.color ? { col: l.color } : {}),
  ...(l.status ? { st: l.status.slice(0, 40) } : {}),
});

/** A friend's shared lesson as a LessonItem, so the usual timetable cards can draw it. */
export const fromTt = (x: TtLesson, i: number): LessonItem => ({
  id: `f-${x.s}-${i}`,
  kind: 'lesson',
  start: x.s,
  end: x.e,
  title: x.n,
  subject: { id: x.n, name: x.n },
  color: x.col,
  teachers: x.t ?? [],
  rooms: x.r ? [x.r] : [],
  groups: x.g ?? [],
  canceled: !!x.c,
  exempted: false,
  test: false,
  status: x.st,
  virtual: [],
});

async function buildSnapshot(accountId: string, fa: FriendsAccount): Promise<Snapshot> {
  const snap: Snapshot = { v: 1, name: fa.name, emoji: fa.emoji, updated: Date.now() };
  await withSession(accountId, async (s) => {
    if (fa.share.avg || fa.share.best) {
      const g = await api.grades(s).catch(() => null);
      if (g) {
        const official = g.overall && isNumeric(g.overall) ? g.overall.points : undefined;
        const avg = official ?? computeAverages(g.grades, g.subjects).overall;
        if (fa.share.avg && avg !== undefined) {
          snap.avg = Math.round(avg * 100) / 100;
          snap.grades = g.grades.length;
          const periods = api.periodsFor(s, api.TabLocation.Grades);
          snap.period = periods.periods.find((p) => p.id === periods.defaultId)?.name;
        }
        if (fa.share.best) {
          const recent = g.grades.filter((x) => Date.now() - x.date < 30 * 86400000);
          let best: Snapshot['best'];
          for (const x of recent) {
            const v = isNumeric(x.value) ? on20(x.value, x.outOf) : undefined;
            if (v !== undefined && (!best || v > best.value)) best = { subject: x.subject.name, value: Math.round(v * 100) / 100 };
          }
          snap.best = best;
        }
      }
    }
    if (fa.share.timetable) {
      // this week + next: the timetable friends can browse
      const from = startOfWeek(startOfDay(Date.now()));
      const lessons = await api.timetable(s, from, addDays(from, 14)).catch(() => null);
      if (lessons) snap.tt = lessons.sort((a, b) => a.start - b.start).map(toTt);
    }
  });
  return snap;
}

// ---- actions ----

export async function enableFriends(accountId: string, name: string, emoji: string, share: Share) {
  let id = await loadIdentity(accountId);
  if (!id) {
    id = newIdentity();
    await SecureStore.setItemAsync(idKey(accountId), JSON.stringify(id));
  }
  useFriends.getState().patch(accountId, { enabled: true, name: name.trim().slice(0, 30), emoji, share, code: friendCode(id.pk) });
  await withNet((net) => net.announce(id));
  useFriends.getState().patch(accountId, { lastAnnounce: Date.now() });
  await syncFriends(accountId).catch(() => {});
}

export async function updateProfile(accountId: string, p: Partial<Pick<FriendsAccount, 'name' | 'emoji' | 'share'>>) {
  useFriends.getState().patch(accountId, p);
  await syncFriends(accountId).catch(() => {});
}

/** Stops sharing: overwrites what friends can see, then forgets the identity. */
export async function disableFriends(accountId: string) {
  const id = await loadIdentity(accountId);
  const fa = friendsOf(accountId);
  if (id) {
    const gone: Snapshot = { v: 1, name: '', emoji: '', updated: Date.now(), removed: true };
    await withNet((net) => Promise.allSettled(fa.friends.map((f) => net.pushSnapshot(id, f.pk, gone)))).catch(() => {});
    await SecureStore.deleteItemAsync(idKey(accountId));
  }
  useFriends.getState().reset(accountId);
  await cancelLunchNotifications();
}

export class FriendError extends Error {
  constructor(public code: 'invalid' | 'notFound' | 'self' | 'already') {
    super(code);
  }
}

async function addByPk(accountId: string, id: Identity, pk: string, nameHint: string) {
  const fa = friendsOf(accountId);
  if (pk === id.pk) throw new FriendError('self');
  if (fa.friends.some((f) => f.pk === pk)) throw new FriendError('already');
  await withNet((net) => net.sendRequest(id, pk, fa.name));
  useFriends.getState().patch(accountId, {
    friends: [...fa.friends, { pk, code: friendCode(pk), name: nameHint, addedAt: Date.now() }],
    requests: fa.requests.filter((r) => r.pk !== pk),
  });
  await syncFriends(accountId).catch(() => {});
}

export async function addFriend(accountId: string, input: string) {
  const code = parseCode(input);
  if (!code) throw new FriendError('invalid');
  const id = await identity(accountId);
  if (code === friendCode(id.pk)) throw new FriendError('self');
  const pk = await withNet((net) => net.lookup(code));
  if (!pk) throw new FriendError('notFound');
  await addByPk(accountId, id, pk, code);
}

export async function acceptRequest(accountId: string, r: Request) {
  await addByPk(accountId, await identity(accountId), r.pk, r.name);
}

export function ignoreRequest(accountId: string, pk: string) {
  const fa = friendsOf(accountId);
  useFriends.getState().patch(accountId, { ignored: [...fa.ignored, pk], requests: fa.requests.filter((r) => r.pk !== pk) });
}

export async function removeFriend(accountId: string, pk: string) {
  const id = await identity(accountId);
  const fa = friendsOf(accountId);
  const gone: Snapshot = { v: 1, name: '', emoji: '', updated: Date.now(), removed: true };
  await withNet((net) => net.pushSnapshot(id, pk, gone)).catch(() => {});
  const snaps = { ...fa.snaps };
  delete snaps[pk];
  // ignore their old request so they don't come back as "wants to add you"
  useFriends.getState().patch(accountId, { friends: fa.friends.filter((f) => f.pk !== pk), snaps, ignored: [...fa.ignored, pk] });
}

let syncing: Promise<void> | null = null;

/** Publish my snapshot to every friend, fetch theirs and new requests,  */
export function syncFriends(accountId: string) {
  syncing ??= (async () => {
    try {
      const fa0 = friendsOf(accountId);
      const id = await loadIdentity(accountId);
      if (!fa0.enabled || !id) return;
      const mine = await buildSnapshot(accountId, fa0);
      await withNet(async (net) => {
        if (Date.now() - fa0.lastAnnounce > 24 * 3600 * 1000) {
          await net.announce(id).catch(() => {});
          useFriends.getState().patch(accountId, { lastAnnounce: Date.now() });
        }
        const fa = friendsOf(accountId);
        await Promise.allSettled(fa.friends.map((f) => net.pushSnapshot(id, f.pk, mine)));
        const pulled = await Promise.all(fa.friends.map(async (f) => [f.pk, await net.pullSnapshot(id, f.pk).catch(() => null)] as const));
        const reqs = await net.requests(id).catch(() => null);
        const now = Date.now();
        const latest = friendsOf(accountId);
        const snaps = { ...latest.snaps };
        for (const [pk, s] of pulled) if (s) snaps[pk] = { ...s, fetchedAt: now };
        const known = new Set([...latest.friends.map((f) => f.pk), ...latest.ignored]);
        useFriends.getState().patch(accountId, {
          mine,
          snaps,
          requests: reqs ? reqs.filter((r) => !known.has(r.pk)) : latest.requests,
          lastSync: now,
        });
      });
      await cancelLunchNotifications();
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

// Old versions scheduled "lunch together" notifications: clear any that are still pending.
const LUNCH_PREFIX = 'ardoise-lunch-';

async function cancelLunchNotifications() {
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(all.filter((n) => n.identifier.startsWith(LUNCH_PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

/** Used by the background task. */
export async function syncActiveFriends() {
  await Promise.all([useFriends.persist.rehydrate(), useAccounts.persist.rehydrate()]);
  const accountId = useAccounts.getState().activeId;
  if (accountId && friendsOf(accountId).enabled) await syncFriends(accountId);
}
