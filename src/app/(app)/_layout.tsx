import * as Notifications from 'expo-notifications';
import { Href, router, Stack } from 'expo-router';
import { useEffect } from 'react';

import { UpdateDialog } from '@/components/UpdateDialog';
import { friendsOf, syncFriends } from '@/lib/friends';
import { useAccounts } from '@/store/accounts';
import { useTheme } from '@/theme';

/** Open the screen a tapped notification points to. */
function useNotificationRouting() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === 'string') router.push(url as Href);
  }, [response]);
}

/** Quiet friends sync when the app opens, so ranking, shared lunches and timetables are fresh in the tabs. */
function useFriendsSync() {
  const accountId = useAccounts((s) => s.activeId);
  useEffect(() => {
    if (!accountId) return;
    const fa = friendsOf(accountId);
    if (fa.enabled && Date.now() - fa.lastSync > 10 * 60000) syncFriends(accountId).catch(() => {});
  }, [accountId]);
}

export default function AppLayout() {
  const { c } = useTheme();
  useNotificationRouting();
  useFriendsSync();
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: 'slide_from_right' }} />
      <UpdateDialog />
    </>
  );
}
