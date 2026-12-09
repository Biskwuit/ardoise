import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { tStatic } from '@/i18n';
import * as api from '@/pronote/api';
import { withSession } from '@/pronote/session';
import type { DiscussionItem, GradeItem, HomeworkItem, NewsEntry } from '@/pronote/types';
import { useAccounts } from '@/store/accounts';
import { useSettings } from '@/store/settings';
import { addDays, startOfDay } from './dates';
import { formatNum } from './grades';
import { subjectInfoStatic } from './subjects';
import { syncActiveFriends } from './friends';
import { BG_TASK, notify, scheduleSummary } from './notifications';

type Seen = { grades: string[]; hw: string[]; news: string[]; msgs: Record<string, number>; init: boolean };
const seenKey = (id: string) => `ardoise-seen:${id}`;

async function loadSeen(id: string): Promise<Seen> {
  const raw = await AsyncStorage.getItem(seenKey(id));
  return raw ? JSON.parse(raw) : { grades: [], hw: [], news: [], msgs: {}, init: false };
}
const saveSeen = (id: string, s: Seen) => AsyncStorage.setItem(seenKey(id), JSON.stringify(s));

/** Mark what the user already saw in-app, so the background check won't re-notify. */
export async function markSeen(
  accountId: string,
  data: { grades?: GradeItem[]; homework?: HomeworkItem[]; news?: NewsEntry[]; discussions?: DiscussionItem[] },
) {
  const s = await loadSeen(accountId);
  if (data.grades) s.grades = [...new Set([...s.grades, ...data.grades.map((g) => g.id)])].slice(-600);
  if (data.homework) s.hw = [...new Set([...s.hw, ...data.homework.map((h) => h.id)])].slice(-600);
  if (data.news) s.news = [...new Set([...s.news, ...data.news.map((n) => n.id)])].slice(-300);
  if (data.discussions) for (const d of data.discussions) s.msgs[d.id] = d.total;
  await saveSeen(accountId, s);
}

export async function runBackgroundCheck() {
  await Promise.all([useAccounts.persist.rehydrate(), useSettings.persist.rehydrate()]);
  const prefs = useSettings.getState().notifications;
  const accountId = useAccounts.getState().activeId;
  if (!prefs.enabled || !accountId) return;
  const locale = useSettings.getState().language === 'en' ? 'en-GB' : 'fr-FR';

  await withSession(accountId, async (s) => {
    const seen = await loadSeen(accountId);
    const first = !seen.init;
    const now = startOfDay(Date.now());

    if (prefs.grades) {
      const g = await api.grades(s).catch(() => null);
      for (const grade of g?.grades ?? []) {
        if (seen.grades.includes(grade.id)) continue;
        seen.grades.push(grade.id);
        if (first) continue;
        const subj = subjectInfoStatic(grade.subject.name);
        const value = grade.value.kind === 0 ? `${formatNum(grade.value.points, locale)}/${grade.outOf.points}` : '—';
        const avg = grade.average?.kind === 0 ? formatNum(grade.average.points, locale) : '—';
        await notify(`${subj.emoji} ${tStatic('notif.newGrade', { subject: subj.name })}`, tStatic('notif.newGradeBody', { value, avg }), { url: '/grades' });
      }
    }

    const hw = await api.homework(s, now, addDays(now, 14)).catch(() => null);
    if (hw) {
      if (prefs.homework) {
        for (const h of hw) {
          if (seen.hw.includes(h.id)) continue;
          seen.hw.push(h.id);
          if (first) continue;
          const subj = subjectInfoStatic(h.subject.name);
          const body = h.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
          await notify(`${subj.emoji} ${tStatic('notif.newHomework', { subject: subj.name })}`, body, { url: '/homework' });
        }
      }
      await scheduleSummary(hw);
    }

    seen.init = true;
    seen.grades = seen.grades.slice(-600);
    seen.hw = seen.hw.slice(-600);
    seen.news = seen.news.slice(-300);
    await saveSeen(accountId, seen);
  });
}

TaskManager.defineTask(BG_TASK, async () => {
  try {
    await runBackgroundCheck();
    // friends: publish my snapshot, fetch theirs, refresh shared-lunch notifications
    await syncActiveFriends().catch(() => {});
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
