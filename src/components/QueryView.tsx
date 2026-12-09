import type { UseQueryResult } from '@tanstack/react-query';
import { ReactNode } from 'react';

import { CenteredLoader, ErrorState } from '@/components/m3';

/** Render loading / error / data states for a query, preferring cached data. */
export function QueryView<T>({ q, children }: { q: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return <CenteredLoader />;
}

export const isStale = (...qs: UseQueryResult<unknown>[]) => qs.some((q) => q.isError && q.data !== undefined);
