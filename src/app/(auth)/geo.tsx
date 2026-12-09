import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, CenteredLoader, EmptyState, IconButton, ListGroup, ListItem, Screen, TextField } from '@/components/m3';
import { useI18n } from '@/i18n';
import { nearbySchools } from '@/pronote/login';

type School = { url: string; name: string; distance: number; postalCode: number };

async function searchAt(latitude: number, longitude: number): Promise<School[]> {
  const list = await nearbySchools(latitude, longitude);
  const seen = new Set<string>();
  return list
    .filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)))
    .sort((a, b) => a.distance - b.distance)
    .map((s) => ({ url: s.url, name: s.name, distance: s.distance, postalCode: s.postalCode }));
}

export default function GeoScreen() {
  const { kind = '6', mode = 'gps' } = useLocalSearchParams<{ kind: string; mode: string }>();
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [city, setCity] = useState<string | null>(null);

  const gps = useQuery({
    queryKey: ['geo-gps'],
    enabled: mode === 'gps',
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    queryFn: async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error(t('auth.geoDenied'));
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return searchAt(pos.coords.latitude, pos.coords.longitude);
    },
  });

  const byCity = useQuery({
    queryKey: ['geo-city', city],
    enabled: mode === 'city' && !!city,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    queryFn: async () => {
      await Location.requestForegroundPermissionsAsync().catch(() => null);
      const res = await Location.geocodeAsync(`${city}, France`);
      return res.length ? searchAt(res[0].latitude, res[0].longitude) : [];
    },
  });

  const q = mode === 'gps' ? gps : byCity;
  const schools = q.data;
  const submit = () => input.trim() && setCity(input.trim());

  return (
    <Screen title={mode === 'gps' ? t('auth.geoTitle') : t('auth.method.search')} back>
      {mode === 'city' ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
          <TextField
            label={t('auth.citySearch')}
            icon="magnify"
            value={input}
            onChangeText={setInput}
            onSubmitEditing={submit}
            returnKeyType="search"
            autoFocus
            trailing={<IconButton icon="arrow-right" variant="filled" onPress={submit} />}
          />
        </View>
      ) : null}
      {q.isFetching ? (
        <CenteredLoader />
      ) : q.isError ? (
        <EmptyState
          icon="map-marker-off-outline"
          title={q.error instanceof Error ? q.error.message : String(q.error)}
          action={<Button label={t('common.retry')} variant="tonal" onPress={() => q.refetch()} />}
        />
      ) : schools && !schools.length ? (
        <EmptyState icon="school-outline" title={t('auth.geoEmpty')} />
      ) : schools ? (
        <ListGroup>
          {schools.map((s, i) => (
            <ListItem
              key={s.url}
              segmented
              first={i === 0}
              last={i === schools.length - 1}
              title={s.name}
              subtitle={`${s.postalCode} · ${s.distance < 1000 ? `${Math.round(s.distance)} m` : `${(s.distance / 1000).toFixed(1)} km`}`}
              icon="school-outline"
              trailing={<IconButton icon="chevron-right" />}
              onPress={() => router.push({ pathname: '/(auth)/url', params: { kind, url: s.url } })}
            />
          ))}
        </ListGroup>
      ) : null}
    </Screen>
  );
}
