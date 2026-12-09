import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { canDraw } from '@/components/Barcode';
import { NText } from '@/components/ui/List';
import { Button, EmptyState, Screen, snack } from '@/components/m3';
import { useI18n } from '@/i18n';
import { useAccounts } from '@/store/accounts';
import { useTheme } from '@/theme';

/** Every format a school canteen card is likely to use. */
const TYPES = ['qr', 'code128', 'code39', 'code93', 'ean13', 'ean8', 'upc_a', 'upc_e', 'itf14', 'codabar', 'pdf417', 'datamatrix', 'aztec'] as const;

export default function CanteenScan() {
  const { t } = useI18n();
  const { c } = useTheme();
  const focused = useIsFocused();
  const [perm, request] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const accountId = useAccounts((s) => s.activeId);

  return (
    <Screen title={t('ts.scanTitle')} subtitle={t('ts.scanHelp')} back scroll={false}>
      <View style={{ flex: 1, margin: 16, marginBottom: 32, borderRadius: 24, overflow: 'hidden', backgroundColor: c.surfaceContainerHighest }}>
        {!perm ? null : !perm.granted ? (
          <EmptyState icon="camera-outline" title={t('auth.qrPermission')} action={<Button label={t('auth.qrGrant')} onPress={request} />} />
        ) : focused ? (
          <>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: [...TYPES] }}
              onBarcodeScanned={({ data, type }) => {
                if (done.current || !accountId) return;
                console.warn('[canteen-scan]', type, JSON.stringify(data));
                if (!canDraw(type, data)) {
                  setError(t('ts.scanUnsupported'));
                  return;
                }
                done.current = true;
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                useAccounts.getState().update(accountId, { canteenCard: { data, type: type.toLowerCase() } });
                snack(t('ts.scanDone'));
                router.back();
              }}
            />
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 280, height: 180, borderRadius: 20, borderWidth: 4, borderColor: '#FFFFFF' }} />
              {error ? (
                <View style={{ marginTop: 16, backgroundColor: c.errorContainer, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 }}>
                  <NText heading="b" color={c.onErrorContainer}>
                    {error}
                  </NText>
                </View>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
