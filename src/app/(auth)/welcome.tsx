import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Text } from '@/components/m3';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

export default function Welcome() {
  const { c } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24, paddingHorizontal: 24, justifyContent: 'space-between' }}>
      <View style={{ gap: 16 }}>
        <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: c.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="school-outline" size={36} color="onPrimaryContainer" />
        </View>
        <Text variant="headlineMedium">Ardoise</Text>
        <Text variant="bodyLarge" color="onSurfaceVariant">
          {t('auth.welcomeBody')}
        </Text>
      </View>
      <View style={{ gap: 12 }}>
        <Button label={t('auth.start')} size="m" full onPress={() => router.push('/(auth)/method')} />
        <Text variant="bodySmall" color="onSurfaceVariant" center>
          {t('auth.disclaimer')}
        </Text>
      </View>
    </View>
  );
}
