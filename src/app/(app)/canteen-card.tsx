import * as Brightness from 'expo-brightness';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Barcode, encode1D } from '@/components/Barcode';
import { NText } from '@/components/ui/List';
import { Screen } from '@/components/m3';
import { useI18n } from '@/i18n';
import { useActiveAccount } from '@/store/accounts';

/** Full-screen card for the Turboself terminal: max brightness, screen kept on. */
export default function CanteenCard() {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const account = useActiveAccount();
  useKeepAwake();

  useEffect(() => {
    // app-level brightness only (no system permission needed); restored when leaving
    Brightness.setBrightnessAsync(1).catch(() => {});
    return () => {
      Brightness.restoreSystemBrightnessAsync().catch(() => {});
    };
  }, []);

  const { fallback } = useLocalSearchParams<{ fallback?: string }>();
  // no scanned card: show the Turboself card number as a QR code
  const card = account?.canteenCard ?? (fallback ? { data: fallback, type: 'qr' } : undefined);
  return (
    <Screen title={t('ts.cardTitle')} back>
      <View style={{ alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingTop: 24 }}>
        {card ? (
          <>
            <Barcode value={card.data} type={card.type} width={width - 48} height={140} />
            <NText heading="h2" style={{ letterSpacing: 2 }}>
              {card.data}
            </NText>
            <NText heading="p2" style={{ textAlign: 'center' }}>
              {t('ts.cardHelp')}
            </NText>
            {card.type !== 'qr' && !encode1D(card.type, card.data)?.exact ? (
              <NText heading="subtitle2" style={{ textAlign: 'center' }}>
                {t('ts.cardApprox', { type: card.type.toUpperCase() })}
              </NText>
            ) : null}
          </>
        ) : (
          <NText heading="p2">{t('ts.noCard')}</NText>
        )}
      </View>
    </Screen>
  );
}
