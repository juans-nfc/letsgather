/** All display goes through the circle's time zone, never the server's or the phone's. */
const fmt = (d: Date, tz: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, ...o }).format(d);

export const timeOf = (d: Date, tz: string) => {
  const t = fmt(d, tz, { hour: 'numeric', minute: '2-digit' });
  return t === '12:00 AM' ? 'midnight' : t;
};
export const longDate = (d: Date, tz: string) => fmt(d, tz, { weekday: 'long', month: 'long', day: 'numeric' });
export const shortDate = (d: Date, tz: string) => fmt(d, tz, { weekday: 'short', month: 'short', day: 'numeric' });
export const monthYear = (d: Date, tz: string) => fmt(d, tz, { month: 'long', year: 'numeric' });

/** YYYY-MM-DD in that time zone. */
export const dayOf = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
/** HH:MM in that time zone, for form fields. */
export const clockOf = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (day: string, style: 'short' | 'long' = 'short') =>
  fmt(new Date(`${day}T00:00:00Z`), 'UTC', { weekday: style });

export const fullDay = (day: string) => fmt(new Date(`${day}T00:00:00Z`), 'UTC', { month: 'long', day: 'numeric' });

/** '17:00:00' becomes '5' or '5:30' with AM/PM. */
export const clockLabel = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}\u00a0${h < 12 ? 'AM' : 'PM'}`;
};

export const validZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
