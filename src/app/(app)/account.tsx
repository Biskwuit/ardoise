import { View } from 'react-native';

import { openUrl } from '@/components/Attachments';
import { Avatar } from '@/components/Avatar';
import { avatarOf } from '@/lib/avatar';
import { QueryView } from '@/components/QueryView';
import { Button, ListGroup, ListItem, Screen, snack, Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import * as api from '@/pronote/api';
import { useAccountInfo } from '@/pronote/queries';
import { withSession } from '@/pronote/session';
import { useActiveAccount } from '@/store/accounts';

export default function AccountScreen() {
  const { t } = useI18n();
  const acc = useActiveAccount();
  const q = useAccountInfo();

  const ical = async (token: string) => {
    try {
      const url = await withSession(acc!.id, async (s) => api.icalURL(s, token));
      await openUrl(url);
      snack(t('tt.icalCopied'));
    } catch (e) {
      snack(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen title={t('acc.title')} back>
      <View style={{ alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <Avatar url={avatarOf(acc)} name={acc?.displayName ?? '?'} size={112} />
        <Text variant="headlineSmallEmph" center>
          {acc?.displayName}
        </Text>
      </View>
      <QueryView q={q}>
        {(a) => {
          const rows = [
            { icon: 'school-outline' as const, title: t('acc.school'), value: acc?.school },
            { icon: 'google-classroom' as const, title: t('acc.class'), value: acc?.className },
            { icon: 'card-account-details-outline' as const, title: t('acc.ine'), value: a.INE },
            { icon: 'email-outline' as const, title: t('acc.email'), value: a.email },
            { icon: 'phone-outline' as const, title: t('acc.phone'), value: a.phone },
            { icon: 'home-outline' as const, title: t('acc.address'), value: [...a.address, `${a.postalCode} ${a.city}`.trim(), a.country].filter(Boolean).join('\n') },
          ].filter((r) => r.value);
          return (
            <View style={{ gap: 16 }}>
              <ListGroup>
                {rows.map((r, i) => (
                  <ListItem key={r.title} segmented first={i === 0} last={i === rows.length - 1} icon={r.icon} overline={r.title} title={r.value!} lines={4} />
                ))}
              </ListGroup>
              {a.iCalToken ? (
                <View style={{ paddingHorizontal: 16 }}>
                  <Button label={t('tt.ical')} icon="calendar-export" variant="tonal" size="m" full onPress={() => ical(a.iCalToken!)} />
                </View>
              ) : null}
            </View>
          );
        }}
      </QueryView>
    </Screen>
  );
}
