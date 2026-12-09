import { useEffect } from 'react';

import { Chip, ChipRow } from '@/components/m3';
import { usePeriods } from '@/pronote/queries';

/** Horizontal chip row selecting a period of a PRONOTE tab. */
export function PeriodPicker({ tab, value, onChange }: { tab: number; value?: string; onChange: (id: string) => void }) {
  const q = usePeriods(tab);
  const def = q.data?.defaultId ?? q.data?.periods[0]?.id;
  useEffect(() => {
    if (!value && def) onChange(def);
  }, [value, def, onChange]);
  if (!q.data?.periods.length) return null;
  return (
    <ChipRow>
      {q.data.periods.map((p) => (
        <Chip key={p.id} label={p.name} selected={(value ?? def) === p.id} onPress={() => onChange(p.id)} />
      ))}
    </ChipRow>
  );
}
