import type { GradeItem, GradeVal, SubjectAverage } from '@/pronote/types';
import type { SimGrade } from '@/store/settings';

export const GradeKind = {
  Error: -1, Grade: 0, Absent: 1, Exempted: 2, NotGraded: 3, Unfit: 4, Unreturned: 5,
  AbsentZero: 6, UnreturnedZero: 7, Congratulations: 8,
} as const;

/** Points on /20, or undefined if the grade does not count. */
export function on20(value: GradeVal, outOf: GradeVal): number | undefined {
  if (value.kind === GradeKind.AbsentZero || value.kind === GradeKind.UnreturnedZero) return 0;
  if (value.kind !== GradeKind.Grade) return undefined;
  if (!outOf.points) return undefined;
  return (value.points / outOf.points) * 20;
}

export const isNumeric = (v?: GradeVal) => !!v && v.kind === GradeKind.Grade;

export function formatNum(n: number | undefined, locale: string, digits = 2) {
  if (n === undefined || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
}

type Entry = { v: number; coef: number; bonus?: boolean; optional?: boolean };

/**
 * Average of a subject following PRONOTE rules (approximation):
 * - bonus grades only count if above 10/20
 * - optional grades only count if they raise the average
 */
export function subjectAverage(entries: Entry[]): number | undefined {
  const base = entries.filter((e) => !e.bonus && !e.optional);
  let sum = base.reduce((a, e) => a + e.v * e.coef, 0);
  let coefs = base.reduce((a, e) => a + e.coef, 0);
  for (const e of entries.filter((x) => x.optional && !x.bonus).sort((a, b) => b.v - a.v)) {
    const cur = coefs ? sum / coefs : undefined;
    if (cur === undefined || e.v > cur) {
      sum += e.v * e.coef;
      coefs += e.coef;
    }
  }
  let avg = coefs ? sum / coefs : undefined;
  const bonus = entries.filter((e) => e.bonus);
  if (avg !== undefined && bonus.length) {
    const extra = bonus.reduce((a, e) => a + Math.max(0, e.v - 10) * e.coef, 0) / Math.max(1, coefs);
    avg = Math.min(20, avg + extra);
  }
  return avg;
}

export function entriesFor(grades: GradeItem[], sims: SimGrade[] = []): Map<string, Entry[]> {
  const m = new Map<string, Entry[]>();
  for (const g of grades) {
    const v = on20(g.value, g.outOf);
    if (v === undefined || !g.coefficient) continue;
    const arr = m.get(g.subject.id) ?? [];
    arr.push({ v, coef: g.coefficient, bonus: g.isBonus, optional: g.isOptional });
    m.set(g.subject.id, arr);
  }
  for (const s of sims) {
    if (!s.outOf) continue;
    const arr = m.get(s.subjectId) ?? [];
    arr.push({ v: (s.value / s.outOf) * 20, coef: s.coefficient });
    m.set(s.subjectId, arr);
  }
  return m;
}

/** Overall average = mean of subject averages (PRONOTE's default without subject coefficients). */
export function overallAverage(subjectAvgs: (number | undefined)[]) {
  const vals = subjectAvgs.filter((x): x is number => x !== undefined);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : undefined;
}

export function computeAverages(grades: GradeItem[], subjects: SubjectAverage[], sims: SimGrade[] = []) {
  const entries = entriesFor(grades, sims);
  const bySubject = new Map<string, number | undefined>();
  const ids = new Set([...subjects.map((s) => s.subject.id), ...entries.keys()]);
  for (const id of ids) {
    const official = subjects.find((s) => s.subject.id === id);
    const hasSims = sims.some((s) => s.subjectId === id);
    const officialVal =
      official?.student && isNumeric(official.student)
        ? (official.student.points / (official.outOf?.points || 20)) * 20
        : undefined;
    bySubject.set(id, !hasSims && officialVal !== undefined ? officialVal : subjectAverage(entries.get(id) ?? []));
  }
  return { bySubject, overall: overallAverage([...bySubject.values()]) };
}

/** Running overall average after each grade date (for the trend chart). */
export function averageHistory(grades: GradeItem[]) {
  const sorted = [...grades].sort((a, b) => a.date - b.date);
  const out: { date: number; value: number }[] = [];
  const acc: GradeItem[] = [];
  for (const g of sorted) {
    acc.push(g);
    const e = entriesFor(acc);
    const avg = overallAverage([...e.values()].map(subjectAverage));
    if (avg === undefined) continue;
    const last = out[out.length - 1];
    if (last && last.date === g.date) last.value = avg;
    else out.push({ date: g.date, value: avg });
  }
  return out;
}

/** Minimum /20 grade with given coefficient needed for a subject to reach target. */
export function neededGrade(entries: Entry[], target: number, coef: number) {
  const base = entries.filter((e) => !e.bonus && !e.optional);
  const sum = base.reduce((a, e) => a + e.v * e.coef, 0);
  const coefs = base.reduce((a, e) => a + e.coef, 0);
  return (target * (coefs + coef) - sum) / coef;
}
