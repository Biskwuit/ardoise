import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Dialog, EmptyState, Screen, Text } from '@/components/m3';
import { TKey, useI18n } from '@/i18n';
import { isPronoteQr, loginErrorKey, loginWithQr } from '@/pronote/login';
import { useTheme } from '@/theme';

export default function QrScreen() {
  const { c, type, shape } = useTheme();
  const { t } = useI18n();
  const focused = useIsFocused();
  const [perm, request] = useCameraPermissions();
  const [data, setData] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const lastBad = useRef(0);

  const submit = async () => {
    if (!data || pin.length !== 4) return;
    setLoading(true);
    setError(null);
    try {
      await loginWithQr(data, pin);
      router.dismissAll();
      router.replace('/');
    } catch (e) {
      const key = loginErrorKey(e);
      const msg = e instanceof Error ? e.message : String(e);
      setError(key ? t(key as TKey) : /expir|jeton|token/i.test(msg) ? t('auth.error.expired') : t('auth.error.generic', { msg }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen title={t('auth.qrTitle')} subtitle={t('auth.qrHelp')} back scroll={false}>
      <View style={{ flex: 1, margin: 16, marginBottom: 32, borderRadius: shape.extraExtraLarge, overflow: 'hidden', backgroundColor: c.surfaceContainerHighest }}>
        {!perm ? null : !perm.granted ? (
          <EmptyState icon="camera-outline" title={t('auth.qrPermission')} action={<Button label={t('auth.qrGrant')} onPress={request} />} />
        ) : focused && !data ? (
          <>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data: d }) => {
                if (data) return;
                if (isPronoteQr(d)) {
                  setData(d);
                  setError(null);
                } else if (Date.now() - lastBad.current > 2500) {
                  lastBad.current = Date.now();
                  setError(t('auth.qrInvalid'));
                }
              }}
            />
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 240, height: 240, borderRadius: 48, borderWidth: 4, borderColor: c.primaryFixed }} />
              {error ? (
                <View style={{ marginTop: 16, backgroundColor: c.errorContainer, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 }}>
                  <Text variant="labelLarge" color="onErrorContainer">
                    {error}
                  </Text>
                </View>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
      <Dialog
        visible={!!data}
        onDismiss={() => {
          setData(null);
          setPin('');
        }}
        icon="lock-outline"
        title={t('auth.pinTitle')}
        actions={
          <>
            <Button label={t('common.cancel')} variant="text" onPress={() => { setData(null); setPin(''); }} />
            <Button label={t('common.continue')} loading={loading} disabled={pin.length !== 4} onPress={submit} />
          </>
        }>
        <Text variant="bodyMedium" color="onSurfaceVariant" center>
          {t('auth.pinBody')}
        </Text>
        <TextInput
          value={pin}
          onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          maxLength={4}
          autoFocus
          secureTextEntry
          style={[type.displaySmallEmph, { color: c.onSurface, textAlign: 'center', letterSpacing: 16, marginTop: 16, paddingVertical: 8, borderRadius: 16, backgroundColor: c.surfaceContainerHighest }]}
        />
        {error ? (
          <Text variant="bodySmall" color="error" center style={{ marginTop: 8 }}>
            {error}
          </Text>
        ) : null}
      </Dialog>
    </Screen>
  );
}
