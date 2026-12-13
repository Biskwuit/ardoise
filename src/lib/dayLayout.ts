/**
 * Laying out one day's classes when some of them overlap.
 * - "Long" items: an outing or activity spanning most of the day (≥ 4 h) that overlaps other classes.
 *   Like in PRONOTE they take priority: the classes they overlap are hidden (the outing replaces them).
 * - Lanes: whatever still overlaps is drawn side by side, like any calendar.
 */
type Span = { id: string; start: number; end: number };

const LONG_MS = 4 * 3600_000;

const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;

export function splitLong<T extends Span>(items: T[]): { long: T[]; rest: T[] } {
  const long = items.filter((l) => l.end - l.start >= LONG_MS && items.some((o) => o !== l && overlaps(l, o)));
  return { long, rest: items.filter((l) => !long.includes(l)) };
}

/** What to show for a day: day-long items win over the classes they overlap. */
export function withPriority<T extends Span>(items: T[]): T[] {
  const { long } = splitLong(items);
  if (!long.length) return items;
  return items.filter((l) => long.includes(l) || !long.some((x) => overlaps(x, l)));
}

/** Lane of each item and how many lanes its group of overlapping items uses. */
export function lanes<T extends Span>(items: T[]): Map<string, { lane: number; of: number }> {
  const out = new Map<string, { lane: number; of: number }>();
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  let group: T[] = [];
  let groupEnd = -Infinity;
  let laneEnds: number[] = [];
  const close = () => {
    for (const g of group) out.get(g.id)!.of = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const it of sorted) {
    if (it.start >= groupEnd) close();
    let lane = laneEnds.findIndex((e) => e <= it.start);
    if (lane < 0) lane = laneEnds.push(it.end) - 1;
    else laneEnds[lane] = it.end;
    out.set(it.id, { lane, of: 1 });
    group.push(it);
    groupEnd = Math.max(groupEnd === -Infinity ? it.end : groupEnd, it.end);
  }
  close();
  return out;
}
