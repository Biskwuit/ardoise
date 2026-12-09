import { useState } from 'react';
import { View } from 'react-native';

import { isStale, QueryView } from '@/components/QueryView';
import { Card, EmptyState, IconButton, Screen, Text } from '@/components/m3';
import { TKey, useI18n } from '@/i18n';
import { addDays, fmtShort, relativeDay, startOfDay, startOfWeek } from '@/lib/dates';
import { useNow } from '@/hooks/useNow';
import { useMenus } from '@/pronote/queries';
import type { FoodItem, MealItem } from '@/pronote/types';
import { useTheme } from '@/theme';

const COURSES: [keyof MealItem, TKey][] = [
  ['entry', 'menu.entry'],
  ['main', 'menu.main'],
  ['side', 'menu.side'],
  ['fromage', 'menu.cheese'],
  ['dessert', 'menu.dessert'],
  ['drink', 'menu.drink'],
];

function Meal({ meal, title }: { meal: MealItem; title: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="labelLarge" color="primary">
        {meal.name || title}
      </Text>
      {COURSES.map(([k, label]) => {
        const foods = meal[k] as FoodItem[] | undefined;
        if (!foods?.length) return null;
        return (
          <View key={k} style={{ flexDirection: 'row', gap: 12 }}>
            <Text variant="labelMedium" color="onSurfaceVariant" style={{ width: 96 }}>
              {t(label)}
            </Text>
            <View style={{ flex: 1, gap: 4 }}>
              {foods.map((f, i) => (
                <View key={i} style={{ gap: 4 }}>
                  <Text variant="bodyMedium">{f.name}</Text>
                  {f.labels.length || f.allergens.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                      {[...f.labels, ...f.allergens].map((l) => (
                        <View key={l.name} style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, backgroundColor: l.color || c.surfaceContainerHighest }}>
                          <Text variant="labelSmall" color="#000">
                            {l.name}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function MenuScreen() {
  const { t, locale } = useI18n();
  const { c } = useTheme();
  const now = useNow(60_000);
  const [week, setWeek] = useState(() => startOfWeek(Date.now()));
  const q = useMenus(week);
  return (
    <Screen
      title={t('menu.title')}
      subtitle={`${fmtShort(locale, week)} – ${fmtShort(locale, addDays(week, 6))}`}
      back
      onRefresh={() => q.refetch()}
      refreshing={q.isRefetching}
      stale={isStale(q)}
      actions={
        <>
          <IconButton icon="chevron-left" onPress={() => setWeek(addDays(week, -7))} />
          <IconButton icon="chevron-right" onPress={() => setWeek(addDays(week, 7))} />
        </>
      }>
      <QueryView q={q}>
        {(days) => {
          const list = days.filter((d) => d.lunch || d.dinner);
          if (!list.length) return <EmptyState icon="food-off-outline" title={t('menu.empty')} shape="flower" />;
          return (
            <View style={{ paddingHorizontal: 16, gap: 12 }}>
              {list.map((d) => {
                const today = startOfDay(d.date).getTime() === startOfDay(now).getTime();
                return (
                  <Card key={d.date} color={today ? c.primaryContainer : c.surfaceContainer} radius={32} style={{ gap: 12 }}>
                    <Text variant="titleLargeEmph" color={today ? 'onPrimaryContainer' : 'onSurface'}>
                      {relativeDay(t, locale, d.date)}
                    </Text>
                    {d.lunch ? <Meal meal={d.lunch} title={t('menu.lunch')} /> : null}
                    {d.dinner ? <Meal meal={d.dinner} title={t('menu.dinner')} /> : null}
                  </Card>
                );
              })}
            </View>
          );
        }}
      </QueryView>
    </Screen>
  );
}
