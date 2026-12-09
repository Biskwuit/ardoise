import { router, useLocalSearchParams } from 'expo-router';
import { ComponentType, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, IconButton, LoadingIndicator, Text } from '@/components/m3';
import { TKey, useI18n } from '@/i18n';
import { deviceUUID, loginErrorKey, loginWithWebToken } from '@/pronote/login';
import { useTheme } from '@/theme';

// The package's intersected platform prop types collapse to `never` under React 19 types.
const WebView = RNWebView as unknown as ComponentType<any>;
type WebViewMessageEvent = { nativeEvent: { data: string } };
type WebViewHandle = { injectJavaScript: (s: string) => void; reload: () => void };

const INFO_ID = '0D264427-EEFC-4810-A9E9-346942A862A4';
const APP_DIALOG = 'A6ABB224-12DD-4E31-AD3E-8A39A1C2C335';

/**
 * Injected in every page: asks PRONOTE's web client to issue a mobile-app token
 * (the same mechanism as the official app) and reports the login state back.
 */
const hookScript = (uuid: string) => `
(function () {
  if (window.__ardoiseHooked) return true;
  window.__ardoiseHooked = true;
  function hook() {
    try {
      window.hookAccesDepuisAppli = function () {
        this.passerEnModeValidationAppliMobile('', '${uuid}');
      };
    } catch (e) {}
  }
  hook();
  setInterval(function () {
    hook();
    try {
      var s = window.loginState;
      if (s) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'loginState', data: s }));
    } catch (e) {}
  }, 700);
  true;
})();
true;
`;

/**
 * Runs on InfoMobileApp.json: hands PRONOTE's ENT token (jetonCAS) to the mobile web client through the
 * cookies the official app sets, so that after the ENT login PRONOTE issues an app token we can use.
 * Then opens the mobile login page. (Same approach as Papillon, GPL-3.0.)
 */
const infoScript = (uuid: string, next: string) => {
  const in5min = new Date(Date.now() + 5 * 60 * 1000).toUTCString();
  const in1y = new Date(Date.now() + 365 * 24 * 3600 * 1000).toUTCString();
  return `
(function () {
  try {
    var json = JSON.parse(document.body.innerText);
    var jeton = json && json.CAS && json.CAS.jetonCAS;
    document.cookie = "appliMobile=; expires=${new Date(0).toUTCString()}";
    if (jeton) {
      document.cookie = "validationAppliMobile=" + jeton + "; expires=${in5min}";
      document.cookie = "uuidAppliMobile=${uuid}; expires=${in5min}";
      document.cookie = "ielang=1036; expires=${in1y}";
    }
  } catch (e) {}
  window.location.assign(${JSON.stringify(next)});
})();
true;
`;
};

export default function WebLogin() {
  const { url, kind = '6', name, ent } = useLocalSearchParams<{ url: string; kind: string; name?: string; ent?: string }>();
  const { c } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const ref = useRef<WebViewHandle>(null);
  const [uuid, setUuid] = useState<string | null>(null);
  const [stage, setStage] = useState<'info' | 'login' | 'finishing' | 'failed'>('info');
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    deviceUUID().then(setUuid);
  }, []);

  const k = kind === '7' ? 7 : 6;
  const page = k === 7 ? 'mobile.parent.html' : 'mobile.eleve.html';
  const infoUrl = `${url}/InfoMobileApp.json?id=${INFO_ID}`;
  // `bydlg` opens PRONOTE's own login form and skips the ENT: only use it when the school has no ENT.
  // Without it, ENT schools redirect to their CAS (e.g. auth.monlycee.net) and come back logged in.
  const loginUrl = ent ? `${url}/${page}?fd=1` : `${url}/${page}?fd=1&bydlg=${APP_DIALOG}`;
  const script = useMemo(() => (uuid ? hookScript(uuid) : ''), [uuid]);

  const onMessage = async (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type !== 'loginState' || !msg.data || busy.current) return;
      const { status, login, mdp } = msg.data as { status?: number; login?: string; mdp?: string };
      if (status !== 0 || !login || !mdp) return;
      busy.current = true;
      setStage('finishing');
      await loginWithWebToken(url, k, login, mdp, uuid!);
      router.dismissAll();
      router.replace('/');
    } catch (err) {
      const key = loginErrorKey(err);
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[ent-login] failed:', msg);
      setError(key ? t(key as TKey) : t('auth.error.generic', { msg }));
      setStage('failed');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}>
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 4 }}>
        <IconButton icon="close" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="titleMedium" numberOfLines={1}>
            {name ?? t('auth.webTitle')}
          </Text>
          <Text variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
            {url}
          </Text>
        </View>
        <IconButton icon="refresh" disabled={stage === 'finishing'} onPress={() => ref.current?.reload()} />
      </View>
      <Card variant="secondary" radius={20} padding={12} style={{ marginHorizontal: 12, marginBottom: 8 }}>
        <Text variant="bodySmall" color={error ? 'error' : 'onSecondaryContainer'}>
          {error ?? t('auth.webHelp')}
        </Text>
      </Card>
      <View style={{ flex: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', backgroundColor: '#fff' }}>
        {uuid ? (
          <WebView
            key={attempt}
            ref={ref}
            source={{ uri: infoUrl }}
            injectedJavaScriptBeforeContentLoaded={script}
            injectedJavaScript={script}
            onMessage={onMessage}
            onNavigationStateChange={(n: { url: string }) => {
              // origin + path only: query strings can carry CAS tickets
              try {
                const u = new URL(n.url);
                console.warn('[ent-web]', u.origin + u.pathname);
              } catch {}
            }}
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            incognito
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
            onLoadEnd={(e: { nativeEvent: { url: string } }) => {
              if (stage === 'info' && e.nativeEvent.url.includes('InfoMobileApp.json')) {
                setStage('login');
                ref.current?.injectJavaScript(infoScript(uuid, loginUrl));
              } else {
                ref.current?.injectJavaScript(script);
              }
            }}
            style={{ flex: 1, opacity: stage === 'login' ? 1 : 0 }}
          />
        ) : null}
        {stage === 'failed' ? (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: c.background }}>
            <Text variant="titleMedium" center>
              {t('auth.webFailed')}
            </Text>
            <Button
              label={t('auth.webRetry')}
              onPress={() => {
                busy.current = false;
                setError(null);
                setStage('info');
                setAttempt((a) => a + 1);
              }}
            />
          </View>
        ) : stage !== 'login' ? (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: c.background }}>
            <LoadingIndicator size={64} contained />
            <Text variant="titleMedium">{stage === 'finishing' ? t('auth.finishing') : t('common.loading')}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
