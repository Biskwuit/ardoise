import { useState } from 'react';
import { View } from 'react-native';

import { Attachments } from '@/components/Attachments';
import { PeriodPicker } from '@/components/PeriodPicker';
import { isStale, QueryView } from '@/components/QueryView';
import { Card, EmptyState, Icon, IconName, Screen, SectionHeader, Tag, Text } from '@/components/m3';
import type { ShapeName } from '@/components/m3/shapes';
import { useI18n } from '@/i18n';
import { fmt, fmtDay, fmtShort } from '@/lib/dates';
import { TabLocation } from '@/pronote/api';
import { useNotebook } from '@/pronote/queries';
import { useTheme } from '@/theme';

function Stat({ value, label }: { icon?: IconName; shape?: ShapeName; value: string; label: string; bg?: string; fg?: string }) {
  return (
    <Card style={{ flex: 1, alignItems: 'center', gap: 2 }} padding={12}>
      <Text variant="titleLarge">{value}</Text>
      <Text variant="labelSmall" color="onSurfaceVariant" center numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

export default function Notebook() {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const [period, setPeriod] = useState<string>();
  const q = useNotebook(period);

  return (
    <Screen
      title={t('nb.title')}
      back
      onRefresh={() => q.refetch()}
      refreshing={q.isRefetching}
      stale={isStale(q)}
      header={
        <View style={{ marginBottom: 12 }}>
          <PeriodPicker tab={TabLocation.Notebook} value={period} onChange={setPeriod} />
        </View>
      }>
      <QueryView q={q}>
        {(d) => {
          const hours = d.absences.reduce((a, x) => a + x.hoursMissed + x.minutesMissed / 60, 0);
          const empty = !d.absences.length && !d.delays.length && !d.punishments.length && !d.observations.length && !d.measures.length;
          return (
            <View>
              <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16 }}>
                <Stat icon="account-off-outline" shape="cookie9" value={String(d.absences.length)} label={t('nb.absences')} bg={c.primaryContainer} fg={c.onPrimaryContainer} />
                <Stat icon="clock-alert-outline" shape="clover4" value={String(d.delays.length)} label={t('nb.delays')} bg={c.tertiaryContainer} fg={c.onTertiaryContainer} />
                <Stat icon="timer-sand" shape="sunny" value={`${Math.round(hours)}h`} label={t('nb.hours')} bg={c.secondaryContainer} fg={c.onSecondaryContainer} />
              </View>
              {empty ? <EmptyState icon="emoticon-happy-outline" title={t('nb.empty')} shape="flower" /> : null}

              {d.absences.length ? <SectionHeader title={t('nb.absences')} /> : null}
              <View style={{ paddingHorizontal: 16, gap: 8 }}>
                {d.absences.map((a) => (
                  <Card key={a.id} color={c.surfaceContainer} radius={24} padding={14}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleSmall">
                          {fmtDay(locale, a.start)}
                        </Text>
                        <Text variant="bodySmall" color="onSurfaceVariant">
                          {fmt(locale, a.start, { hour: '2-digit', minute: '2-digit' })} → {fmt(locale, a.end, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </Text>
                        <Text variant="bodySmall" color="onSurfaceVariant">
                          {t('nb.hoursMissed', { h: a.hoursMissed, m: String(a.minutesMissed).padStart(2, '0') })}
                          {a.reason ? ` · ${t('nb.reason', { r: a.reason })}` : ''}
                        </Text>
                      </View>
                      <Tag label={a.justified ? t('nb.justified') : t('nb.unjustified')} bg={a.justified ? c.successContainer : c.errorContainer} fg={a.justified ? c.onSuccessContainer : c.onErrorContainer} icon={a.justified ? 'check' : 'alert-outline'} />
                    </View>
                  </Card>
                ))}
              </View>

              {d.delays.length ? <SectionHeader title={t('nb.delays')} /> : null}
              <View style={{ paddingHorizontal: 16, gap: 8 }}>
                {d.delays.map((x) => (
                  <Card key={x.id} color={c.surfaceContainer} radius={24} padding={14}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleSmall">{fmtDay(locale, x.date)}</Text>
                        <Text variant="bodySmall" color="onSurfaceVariant">
                          {t('nb.minutesLate', { n: x.minutes })}
                          {x.reason ? ` · ${x.reason}` : ''}
                        </Text>
                      </View>
                      <Tag label={x.justified ? t('nb.justified') : t('nb.unjustified')} bg={x.justified ? c.successContainer : c.errorContainer} fg={x.justified ? c.onSuccessContainer : c.onErrorContainer} />
                    </View>
                  </Card>
                ))}
              </View>

              {d.punishments.length ? <SectionHeader title={t('nb.punishments')} /> : null}
              <View style={{ paddingHorizontal: 16, gap: 8 }}>
                {d.punishments.map((p) => (
                  <Card key={p.id} color={c.errorContainer} radius={24} padding={14} style={{ gap: 4 }}>
                    <Text variant="titleSmall" color="onErrorContainer">
                      {p.title} · {fmtShort(locale, p.date)}
                    </Text>
                    <Text variant="bodySmall" color="onErrorContainer">
                      {t('nb.given', { who: p.giver })}
                      {p.durationMinutes ? ` · ${t('common.minutes', { n: p.durationMinutes })}` : ''}
                    </Text>
                    {p.reasons.length ? <Text variant="bodySmall" color="onErrorContainer">{t('nb.reason', { r: p.reasons.join(', ') })}</Text> : null}
                    {p.circumstances ? <Text variant="bodySmall" color="onErrorContainer">{p.circumstances}</Text> : null}
                    {p.workToDo ? <Text variant="bodySmall" color="onErrorContainer">{t('nb.work')} : {p.workToDo}</Text> : null}
                    <Attachments files={p.files} />
                  </Card>
                ))}
              </View>

              {d.observations.length ? <SectionHeader title={t('nb.observations')} /> : null}
              <View style={{ paddingHorizontal: 16, gap: 8 }}>
                {d.observations.map((o) => {
                  const positive = o.kind === 2;
                  return (
                    <Card key={o.id} color={positive ? c.successContainer : c.surfaceContainer} radius={24} padding={14}>
                      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <Icon name={positive ? 'thumb-up-outline' : o.kind === 0 ? 'book-alert-outline' : 'eye-outline'} color={positive ? 'onSuccessContainer' : 'onSurfaceVariant'} />
                        <View style={{ flex: 1 }}>
                          <Text variant="titleSmall" color={positive ? 'onSuccessContainer' : 'onSurface'}>
                            {o.name}
                          </Text>
                          <Text variant="bodySmall" color={positive ? 'onSuccessContainer' : 'onSurfaceVariant'}>
                            {fmtShort(locale, o.date)}
                            {o.subject ? ` · ${o.subject}` : ''}
                            {o.reason ? ` · ${o.reason}` : ''}
                          </Text>
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>

              {d.measures.length ? <SectionHeader title={t('nb.measures')} /> : null}
              <View style={{ paddingHorizontal: 16, gap: 8 }}>
                {d.measures.map((m) => (
                  <Card key={m.id} color={c.surfaceContainer} radius={24} padding={14}>
                    <Text variant="titleSmall">{m.title}</Text>
                    <Text variant="bodySmall" color="onSurfaceVariant">
                      {fmtShort(locale, m.start)} → {fmtShort(locale, m.end)}
                    </Text>
                    {m.comments ? <Text variant="bodySmall">{m.comments}</Text> : null}
                  </Card>
                ))}
              </View>
            </View>
          );
        }}
      </QueryView>
    </Screen>
  );
}
