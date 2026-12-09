import * as Notifications from 'expo-notifications';
import { Href, router, Stack } from 'expo-router';
import { useEffect } from 'react';

import { UpdateDialog } from '@/components/UpdateDialog';
import { useTheme } from '@/theme';

/** Open the screen a tapped notification points to. */
function useNotificationRouting() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === 'string') router.push(url as Href);
  }, [response]);
}

export default function AppLayout() {
  const { c } = useTheme();
  useNotificationRouting();
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: 'slide_from_right' }} />
      <UpdateDialog />
    </>
  );
}
