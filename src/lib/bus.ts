/**
 * Bus departures through the Ardoise relay (Docker on the owner's Pi, see relay/bus).
 * The relay holds the IDF Mobilités key and caches each stop, so phones never call PRIM directly.
 * Departures are only fetched while a screen showing them is focused and the app is in the foreground.
 */
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useSettings } from '@/store/settings';

export type Departure = {
  line: string;
  mode?: string;
  color?: string;
  textColor?: string;
  destination: string;
  direction?: string;
  expected?: string;
  aimed?: string;
  status?: string;
  atStop?: boolean;
};
export type StopResult = { id: string; name: string; town?: string; type?: string };

export class BusError extends Error {
  constructor(public code: 'noRelay' | 'unreachable' | 'quota' | 'noKey' | 'unauthorized' | 'server') {
    super(code);
  }
}

async function call<T>(path: string): Promise<T> {
  const { busRelayUrl, busToken } = useSettings.getState();
  const base = busRelayUrl.trim().replace(/\/+$/, '');
  if (!base) throw new BusError('noRelay');
  let r: Response;
  try {
    r = await fetch(`${base}${path}`, { headers: busToken ? { 'x-ardoise-token': busToken } : {}, signal: AbortSignal.timeout(12000) });
  } catch {
    throw new BusError('unreachable');
  }
  if (r.status === 429) throw new BusError('quota');
  if (r.status === 503) throw new BusError('noKey');
  if (r.status === 401) throw new BusError('unauthorized');
  if (!r.ok) throw new BusError('server');
  return r.json() as Promise<T>;
}

export const fetchDepartures = (stop: string) => call<{ stop: string; fetchedAt: string; departures: Departure[]; stale?: boolean }>(`/v1/departures?stop=${encodeURIComponent(stop)}`);
export const searchStops = (q: string) => call<{ stops: StopResult[] }>(`/v1/stops?q=${encodeURIComponent(q)}`);
export const nearbyStops = (lat: number, lon: number) => call<{ stops: StopResult[] }>(`/v1/stops?lat=${lat}&lon=${lon}`);
export const relayHealth = () => call<{ ok: boolean; keySet: boolean; usedToday: number; dailyCap: number }>('/health');

/** True while the screen is focused and the app is in the foreground: the only time we poll. */
export function useLiveScreen() {
  const [focused, setFocused] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  return focused && foreground;
}

export function useDepartures(stop: string, live: boolean) {
  const relay = useSettings((s) => s.busRelayUrl);
  return useQuery({
    queryKey: ['bus', relay, stop],
    queryFn: () => fetchDepartures(stop),
    enabled: live,
    refetchInterval: live ? 45_000 : false,
    refetchIntervalInBackground: false,
    staleTime: 30_000,
    gcTime: 10 * 60_000,
    retry: (n, e) => n < 1 && !(e instanceof BusError && ['quota', 'noKey', 'unauthorized', 'noRelay'].includes(e.code)),
  });
}

export const departureTime = (d: Departure) => Date.parse(d.expected ?? d.aimed ?? '');
