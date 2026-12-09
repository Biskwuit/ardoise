export const DAY = 86_400_000;

export function startOfDay(d: Date | number) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date | number, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Monday 00:00 of the week containing d. */
export function startOfWeek(d: Date | number) {
  const x = startOfDay(d);
  const day = (x.getDay() + 6) % 7;
  return addDays(x, -day);
}

export const sameDay = (a: Date | number, b: Date | number) => startOfDay(a).getTime() === startOfDay(b).getTime();

export const isoDay = (d: Date | number) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export function fmt(locale: string, d: Date | number, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, opts).format(new Date(d));
}

export const fmtTime = (locale: string, d: Date | number) => fmt(locale, d, { hour: '2-digit', minute: '2-digit' });
export const fmtDay = (locale: string, d: Date | number) => fmt(locale, d, { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtShort = (locale: string, d: Date | number) => fmt(locale, d, { day: 'numeric', month: 'short' });
export const fmtWeekday = (locale: string, d: Date | number) => fmt(locale, d, { weekday: 'short' });

export function relativeDay(
  t: (k: 'common.today' | 'common.tomorrow' | 'common.yesterday') => string,
  locale: string,
  d: Date | number,
) {
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(Date.now()).getTime()) / DAY);
  if (diff === 0) return t('common.today');
  if (diff === 1) return t('common.tomorrow');
  if (diff === -1) return t('common.yesterday');
  const s = fmtDay(locale, d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fromNow(locale: string, d: number) {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const diff = d - Date.now();
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute');
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
  return rtf.format(Math.round(hours / 24), 'day');
}
