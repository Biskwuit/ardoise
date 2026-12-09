import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ButtonGroup, Card, Icon, Screen, Text, TextField } from '@/components/m3';
import { useI18n } from '@/i18n';
import { checkInstance, normaliseUrl } from '@/pronote/login';

type Info = { url: string; name: string; ent?: string };

export default function UrlScreen() {
  const params = useLocalSearchParams<{ kind?: string; url?: string }>();
  const { t } = useI18n();
  const [kind, setKind] = useState<'6' | '7'>(params.kind === '7' ? '7' : '6');
  const [value, setValue] = useState(params.url ?? '');
  const [submitted, setSubmitted] = useState<string | null>(params.url ?? null);

  const q = useQuery({
    queryKey: ['instance-check', submitted],
    enabled: !!submitted,
    retry: false,
    gcTime: 0,
    networkMode: 'always',
    queryFn: async (): Promise<Info> => {
      const url = normaliseUrl(submitted!);
      const inst = await checkInstance(url);
      let ent: string | undefined;
      if (inst.casURL) {
        try {
          ent = new URL(inst.casURL).hostname;
        } catch {
          ent = inst.casURL;
        }
      }
      return { url, name: inst.name, ent };
    },
  });
  const info = q.data;
  const loading = q.isFetching;
  const error = q.isError ? t('auth.urlInvalid') : undefined;
  const check = (raw: string) => {
    if (!raw.trim()) return;
    if (raw.trim() === submitted) q.refetch();
    else setSubmitted(raw.trim());
  };

  return (
    <Screen title={t('auth.urlTitle')} back>
      <View style={{ paddingHorizontal: 16, gap: 16 }}>
        <ButtonGroup
          value={kind}
          onChange={setKind}
          size={48}
          options={[
            { value: '6', label: t('auth.kind.student'), icon: 'school-outline' },
            { value: '7', label: t('auth.kind.parent'), icon: 'account-child-outline' },
          ]}
        />
        <TextField
          label="URL"
          icon="web"
          value={value}
          onChangeText={setValue}
          placeholder={t('auth.urlHint')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onSubmitEditing={() => check(value)}
          error={error}
        />
        {!info || loading ? (
          <Button label={loading ? t('auth.checking') : t('common.continue')} loading={loading} size="m" full onPress={() => check(value)} />
        ) : (
          <Card variant="primary" radius={32} padding={20}>
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Icon name="school" color="onPrimaryContainer" size={28} />
                <Text variant="titleLargeEmph" color="onPrimaryContainer" style={{ flex: 1 }}>
                  {info.name}
                </Text>
              </View>
              {info.ent ? (
                <Text variant="bodyMedium" color="onPrimaryContainer">
                  {t('auth.entDetected', { name: info.ent })}
                </Text>
              ) : null}
              <Button
                label={info.ent ? t('auth.ent') : t('auth.webTitle')}
                icon="login"
                size="m"
                full
                onPress={() => router.push({ pathname: '/(auth)/web', params: { url: info.url, kind, name: info.name, ...(info.ent ? { ent: '1' } : {}) } })}
              />
            </View>
          </Card>
        )}
      </View>
    </Screen>
  );
}
