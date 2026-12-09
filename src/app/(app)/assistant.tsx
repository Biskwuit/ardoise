import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, ScrollViewInstance, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Markdown } from '@/components/Markdown';
import { NItem, NList, NText } from '@/components/ui/List';
import { Button, Chip, Icon, IconButton, Screen, snack, Switch } from '@/components/m3';
import { useI18n } from '@/i18n';
import { aiChat, AiError, AiMessage, schoolContext, systemPrompt } from '@/lib/ai';
import { addDays, startOfDay, startOfWeek } from '@/lib/dates';
import { useGrades, useHomework, useTimetable } from '@/pronote/queries';
import { useActiveAccount } from '@/store/accounts';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme';
import { withAlpha } from '@/theme/colors';
import { firstName } from '@/components/Avatar';

type Msg = { role: 'user' | 'assistant'; content: string; error?: boolean };

function Consent() {
  const { t } = useI18n();
  const { c } = useTheme();
  const set = useSettings((s) => s.set);
  return (
    <View style={{ padding: 16, gap: 16 }}>
      <View style={{ width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(c.primary, 0.15) }}>
        <Icon name="shimmer" size={30} color={c.primary} />
      </View>
      <NText heading="h1">{t('ai.consentTitle')}</NText>
      <NText style={{ lineHeight: 23 }}>{t('ai.consentBody')}</NText>
      <NText heading="p2" style={{ fontSize: 14 }}>
        {t('ai.disclaimer')}
      </NText>
      <Button label={t('ai.consentAccept')} size="m" full onPress={() => set({ aiConsent: true })} />
    </View>
  );
}

export default function Assistant() {
  const { t, lang, locale } = useI18n();
  const { c, type } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ prompt?: string }>();
  const account = useActiveAccount();
  const { aiConsent, aiShareData, set } = useSettings();

  const [today] = useState(() => startOfDay(Date.now()));
  const grades = useGrades();
  const hw = useHomework(today, addDays(today, 14));
  const tt = useTimetable(startOfWeek(today));
  const dataLoading = aiShareData && (grades.isLoading || hw.isLoading || tt.isLoading);

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const [autoSent, setAutoSent] = useState(false);

  const send = async (content: string, history: Msg[] = msgs) => {
    const q = content.trim();
    if (!q || busy) return;
    const next: Msg[] = [...history.filter((m) => !m.error), { role: 'user', content: q }];
    setMsgs(next);
    setText('');
    setBusy(true);
    const system: AiMessage[] = [{ role: 'system', content: systemPrompt(lang, firstName(account?.displayName)) }];
    if (aiShareData) {
      system.push({ role: 'system', content: schoolContext(locale, { grades: grades.data, homework: hw.data, lessons: tt.data }) });
    }
    try {
      const answer = await aiChat([...system, ...next.slice(-12).map((m) => ({ role: m.role, content: m.content }))]);
      setMsgs([...next, { role: 'assistant', content: answer }]);
    } catch (e) {
      setMsgs([...next, { role: 'assistant', content: e instanceof AiError ? t('ai.error') : String(e), error: true }]);
    } finally {
      setBusy(false);
    }
  };

  // Prompt passed from another screen ("Aide IA" on a homework, grades analysis): send once data is ready.
  const pending = aiConsent && !!params.prompt && !dataLoading && !autoSent;
  useEffect(() => {
    if (!pending || !params.prompt) return;
    const id = setTimeout(() => {
      setAutoSent(true);
      send(params.prompt!, []);
    }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(id);
  }, [msgs.length, busy]);

  const lastUser = [...msgs].reverse().find((m) => m.role === 'user');
  const suggestions = [
    { label: t('ai.s.week'), prompt: t('ai.s.weekPrompt') },
    { label: t('ai.s.grades'), prompt: t('ai.s.gradesPrompt') },
    { label: t('ai.s.plan'), prompt: t('ai.s.planPrompt') },
    { label: t('ai.s.quiz'), prompt: t('ai.s.quizPrompt') },
  ];

  if (!aiConsent) {
    return (
      <Screen title={t('ai.title')} back>
        <Consent />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Screen
        title={t('ai.title')}
        subtitle="ch.at"
        back
        scroll={false}
        actions={msgs.length ? <IconButton icon="broom" accessibilityLabel={t('ai.clear')} onPress={() => setMsgs([])} /> : null}>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 8, gap: 12 }}>
          {msgs.length === 0 ? (
            <View style={{ gap: 16 }}>
              <View style={{ marginHorizontal: 16, gap: 6 }}>
                <Icon name="shimmer" size={30} color={c.primary} />
                <NText heading="h2">{t('ai.hello')}</NText>
              </View>
              <NList>
                <NItem trailing={<Switch value={aiShareData} onValueChange={(v) => set({ aiShareData: v })} />}>
                  <NText heading="h4">{t('ai.shareData')}</NText>
                  <NText heading="p2" style={{ fontSize: 14 }}>
                    {t('ai.shareDataSub')}
                  </NText>
                </NItem>
              </NList>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 16 }}>
                {suggestions.map((s) => (
                  <Chip key={s.label} label={s.label} onPress={() => send(s.prompt)} />
                ))}
              </View>
            </View>
          ) : null}
          {msgs.map((m, i) => {
            const mine = m.role === 'user';
            return (
              <View key={i} style={{ alignItems: mine ? 'flex-end' : 'flex-start', paddingHorizontal: 16 }}>
                <Pressable
                  onLongPress={() => {
                    Clipboard.setStringAsync(m.content).then(() => snack('📋'));
                  }}
                  style={{
                    maxWidth: mine ? '85%' : '100%',
                    padding: 14,
                    borderRadius: 18,
                    borderBottomRightRadius: mine ? 6 : 18,
                    borderBottomLeftRadius: mine ? 18 : 6,
                    backgroundColor: mine ? c.primary : m.error ? c.errorContainer : c.surfaceContainerLow,
                  }}>
                  {mine ? <NText color={c.onPrimary}>{m.content}</NText> : <Markdown text={m.content} color={m.error ? c.onErrorContainer : undefined} />}
                </Pressable>
                {m.error && lastUser ? (
                  <Button label={t('ai.retry')} variant="text" icon="refresh" onPress={() => send(lastUser.content, msgs.slice(0, msgs.lastIndexOf(lastUser)))} />
                ) : null}
              </View>
            );
          })}
          {busy ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 }}>
              <ActivityIndicator color={c.primary} />
              <NText heading="p2">{t('ai.thinking')}</NText>
            </View>
          ) : null}
          {params.prompt && !autoSent && dataLoading ? (
            <View style={{ alignItems: 'center', padding: 16 }}>
              <ActivityIndicator color={c.primary} />
            </View>
          ) : null}
          {msgs.length ? (
            <NText heading="subtitle2" style={{ textAlign: 'center', marginHorizontal: 24 }}>
              {t('ai.disclaimer')}
            </NText>
          ) : null}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, paddingBottom: insets.bottom + 12, backgroundColor: c.surfaceContainer, borderTopWidth: 0.5, borderTopColor: c.outlineVariant }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('ai.placeholder')}
            placeholderTextColor={c.onSurfaceVariant}
            multiline
            style={[type.bodyLarge, { flex: 1, color: c.onSurface, backgroundColor: c.background, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10, maxHeight: 140 }]}
          />
          <IconButton icon="send" variant="filled" size={48} disabled={!text.trim() || busy} onPress={() => send(text)} />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
