import { QueryCache, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NewDiscussionRecipient } from 'pawnote';

import { addDays, isoDay } from '@/lib/dates';
import { useAccounts } from '@/store/accounts';
import * as api from './api';
import { getSession, isRateLimited, withSession } from './session';
import type { HomeworkItem } from './types';

export const queryClient = new QueryClient({
  // Log failures to logcat (tag ReactNativeJS) so release builds can be debugged over adb.
  queryCache: new QueryCache({
    onError: (e, q) => console.warn(`[query ${JSON.stringify(q.queryKey)}]`, e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e)),
  }),
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24 * 14,
      // PRONOTE limits how many requests it accepts: keep data 15 min before refetching on its own,
      // and never retry a "slow down" (that's what makes it last) or a needed re-login
      staleTime: 1000 * 60 * 15,
      retry: (n, e: unknown) => n < 1 && !isRateLimited(e) && !(e instanceof Error && e.message === 'relogin'),
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'offlineFirst' },
  },
});

function useAccountId() {
  return useAccounts((s) => s.activeId);
}

function useChildKey() {
  return useAccounts((s) => {
    const a = s.accounts.find((x) => x.id === s.activeId);
    return `${s.activeId}:${a?.childIndex ?? 0}`;
  });
}

function useP<T>(key: unknown[], fn: (s: Awaited<ReturnType<typeof getSession>>) => Promise<T>, enabled = true) {
  const id = useAccountId();
  const ck = useChildKey();
  return useQuery({
    queryKey: [ck, ...key],
    queryFn: () => withSession(id!, fn),
    enabled: !!id && enabled,
  });
}

export const useInstanceInfo = () => useP(['instance'], async (s) => api.instanceInfo(s));

export const usePeriods = (tab: number) => useP(['periods', tab], async (s) => api.periodsFor(s, tab as never));

export const useTimetable = (weekStart: Date) =>
  useP(['timetable', isoDay(weekStart)], (s) => api.timetable(s, weekStart, addDays(weekStart, 6)));

export const useHomework = (from: Date, to: Date) =>
  useP(['homework', isoDay(from), isoDay(to)], (s) => api.homework(s, from, to));

export const useGrades = (periodId?: string) => useP(['grades', periodId ?? 'default'], (s) => api.grades(s, periodId));

export const useNotebook = (periodId?: string) =>
  useP(['notebook', periodId ?? 'default'], (s) => api.notebook(s, periodId));

export const useNews = () => useP(['news'], (s) => api.news(s));

export const useDiscussions = (enabled = true) => useP(['discussions'], (s) => api.discussions(s), enabled);

export const useMessages = (id: string) => useP(['messages', id], (s) => api.messages(s, id));

export const useMenus = (date: Date) => useP(['menus', isoDay(date)], (s) => api.menus(s, date));

export const useEvaluations = (periodId?: string) =>
  useP(['evaluations', periodId ?? 'default'], (s) => api.evaluations(s, periodId));

export const useGradebook = (periodId?: string) =>
  useP(['gradebook', periodId ?? 'default'], (s) => api.gradebook(s, periodId));

export const useResources = (from: Date, to: Date) =>
  useP(['resources', isoDay(from), isoDay(to)], (s) => api.resources(s, from, to));

export const useResource = (id?: string) => useP(['resource', id], (s) => api.resource(s, id!), !!id);

export const useAccountInfo = () => useP(['account'], (s) => api.account(s));

export const useHomeLinks = () => useP(['homeLinks'], (s) => api.homeLinks(s));

/** Generic mutation helper bound to the active account. */
export function useAction<V>(fn: (s: Awaited<ReturnType<typeof getSession>>, v: V) => Promise<unknown>, invalidate: string[]) {
  const id = useAccountId();
  const ck = useChildKey();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: V) => withSession(id!, (s) => fn(s, v)),
    onSettled: () => invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [ck, k] })),
  });
}

export function useToggleHomework() {
  const id = useAccountId();
  const ck = useChildKey();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ hw, done }: { hw: HomeworkItem; done: boolean }) =>
      withSession(id!, (s) => api.setHomeworkDone(s, hw.id, done)),
    onMutate: async ({ hw, done }) => {
      const key = [ck, 'homework'];
      await qc.cancelQueries({ queryKey: key });
      const snaps = qc.getQueriesData<HomeworkItem[]>({ queryKey: key });
      qc.setQueriesData<HomeworkItem[]>({ queryKey: key }, (old) =>
        old?.map((x) => (x.id === hw.id ? { ...x, done } : x)),
      );
      return { snaps };
    },
    onError: (_e, _v, ctx) => ctx?.snaps.forEach(([k, d]) => qc.setQueryData(k, d)),
    onSettled: () => qc.invalidateQueries({ queryKey: [ck, 'homework'] }),
  });
}

export const useSendMessage = () =>
  useAction((s, v: { id: string; content: string }) => api.sendMessage(s, v.id, v.content), ['messages', 'discussions']);

export const useTrashDiscussion = () => useAction((s, id: string) => api.trashDiscussion(s, id), ['discussions']);

export const useCreateDiscussion = () =>
  useAction(
    (s, v: { subject: string; content: string; to: NewDiscussionRecipient[] }) =>
      api.createDiscussion(s, v.subject, v.content, v.to),
    ['discussions'],
  );

export const useNewsAck = () => useAction((s, id: string) => api.newsAcknowledge(s, id), ['news']);
export const useNewsRead = () => useAction((s, id: string) => api.newsMarkRead(s, id), ['news']);
export const useSurveySubmit = () =>
  useAction(
    (s, v: { id: string; answers: Record<string, { selected?: number[]; text?: string }> }) =>
      api.newsSubmitSurvey(s, v.id, v.answers),
    ['news'],
  );
