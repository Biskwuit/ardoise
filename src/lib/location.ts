import * as Location from 'expo-location';

import { tStatic } from '@/i18n';

/** A location problem with a message ready to show. */
export class LocationError extends Error {}

/**
 * Where the phone is, without hanging: a fresh GPS fix can take forever indoors (and
 * getCurrentPositionAsync has no timeout), so reuse a recent enough known position first,
 * and give up on a new fix after `timeoutMs`. Errors carry a user-facing message.
 */
export async function locate({ maxAgeMs, timeoutMs = 12_000 }: { maxAgeMs: number; timeoutMs?: number }) {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new LocationError(tStatic('auth.geoDenied'));
  if (!(await Location.hasServicesEnabledAsync().catch(() => true))) throw new LocationError(tStatic('loc.off'));
  const last = await Location.getLastKnownPositionAsync({ maxAge: maxAgeMs }).catch(() => null);
  if (last) return last.coords;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new LocationError(tStatic('loc.timeout'))), timeoutMs);
      }),
    ]);
    return pos.coords;
  } finally {
    clearTimeout(timer);
  }
}

/** Reject after `ms` with `message` (for network calls that have no timeout of their own). */
export function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error(message)), ms)))]).finally(() => clearTimeout(timer));
}
