import { locale, type Lang } from './i18n';

type HasLang = { lang: Lang };
/** All display goes through the group's time zone, never the server's or the phone's. */
const fmt = (d: Date, tz: string, t: HasLang, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale(t.lang), { timeZone: tz, ...o }).format(d);
const noon = (day: string) => new Date(`${day}T12:00:00Z`);

export const timeOf = (d: Date, tz: string, t: HasLang) =>
  clockOf(d, tz) === '00:00' ? (t.lang === 'es' ? 'medianoche' : 'midnight') : fmt(d, tz, t, { hour: 'numeric', minute: '2-digit' });
export const longDate = (d: Date, tz: string, t: HasLang) => fmt(d, tz, t, { weekday: 'long', month: 'long', day: 'numeric' });
export const shortDate = (d: Date, tz: string, t: HasLang) => fmt(d, tz, t, { weekday: 'short', month: 'short', day: 'numeric' });
export const monthYear = (d: Date, tz: string, t: HasLang) => fmt(d, tz, t, { month: 'long', year: 'numeric' });

/** YYYY-MM-DD in that time zone. */
export const dayOf = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
/** HH:MM in that time zone, for form fields. */
export const clockOf = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (day: string, t: HasLang, style: 'short' | 'long' = 'short') => fmt(noon(day), 'UTC', t, { weekday: style });
export const fullDay = (day: string, t: HasLang) => fmt(noon(day), 'UTC', t, { month: 'long', day: 'numeric' });
export const monthNames = (t: HasLang) => Array.from({ length: 12 }, (_, m) => fmt(new Date(Date.UTC(2024, m, 15)), 'UTC', t, { month: 'long' }));

/** '17:30:00' becomes 5:30 PM, and '17:00:00' becomes 5 PM. In Spanish it comes with its article: las 5 p.m., la 1 p.m. */
export const clockLabel = (time: string, t: HasLang) => {
  const [h, m] = time.split(':').map(Number);
  const half = t.lang === 'es' ? (h < 12 ? 'a.m.' : 'p.m.') : h < 12 ? 'AM' : 'PM';
  const article = t.lang === 'es' ? (h % 12 === 1 ? 'la ' : 'las ') : '';
  return `${article}${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}\u00a0${half}`;
};

export const validZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
