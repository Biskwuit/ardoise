import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { tStatic } from '@/i18n';
import type { HomeworkItem } from '@/pronote/types';
import { useSettings } from '@/store/settings';
import { addDays, sameDay } from './dates';

export const BG_TASK = 'ardoise-background-check';
const SUMMARY_ID = 'ardoise-daily-summary';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('school', {
      name: 'Vie scolaire',
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
    });
  }
}

export async function requestNotificationPermission() {
  await ensureChannel();
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

export async function notify(title: string, body?: string, data?: Record<string, unknown>) {
  await Notifications.scheduleNotificationAsync({
    content: { title, body: body ?? '', data: data ?? {} },
    trigger: Platform.OS === 'android' ? { channelId: 'school' } as Notifications.NotificationTriggerInput : null,
  });
}

/** Schedules (or refreshes) the evening summary of homework due tomorrow. */
export async function scheduleSummary(homework: HomeworkItem[]) {
  const prefs = useSettings.getState().notifications;
  await Notifications.cancelScheduledNotificationAsync(SUMMARY_ID).catch(() => {});
  if (!prefs.enabled || !prefs.dailySummary) return;
  const now = new Date();
  const at = new Date();
  at.setHours(prefs.summaryHour, 0, 0, 0);
  if (at <= now) return;
  const tomorrow = addDays(now, 1);
  const due = homework.filter((h) => sameDay(h.deadline, tomorrow) && !h.done);
  const subjects = [...new Set(due.map((h) => h.subject.name))].join(', ');
  await Notifications.scheduleNotificationAsync({
    identifier: SUMMARY_ID,
    content: {
      title: due.length ? tStatic('notif.summaryTitle', { n: due.length }) : tStatic('notif.summaryNone'),
      body: subjects,
      data: { url: '/homework' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'school' },
  });
}

export async function setupNotifications() {
  await ensureChannel();
  const prefs = useSettings.getState().notifications;
  const registered = await import('expo-task-manager').then((tm) => tm.isTaskRegisteredAsync(BG_TASK));
  if (prefs.enabled && !registered) {
    await BackgroundTask.registerTaskAsync(BG_TASK, { minimumInterval: 30 });
  } else if (!prefs.enabled && registered) {
    await BackgroundTask.unregisterTaskAsync(BG_TASK);
  }
}
