import { APP_URL } from './env';
import type { Gathering } from './auth';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

/** Calendar lines may be at most 75 bytes, continued with a leading space. */
function fold(line: string) {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) {
      out.push(cur);
      cur = ' ';
    }
    cur += ch;
  }
  return [...out, cur].join('\r\n');
}

type Entry = Pick<Gathering, 'id' | 'title' | 'place' | 'note' | 'starts_at' | 'ends_at' | 'revision' | 'cancelled_at'>;

export function calendar(name: string, entries: (Entry & { path: string })[]) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', "PRODID:-//Let's Gather//EN", 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const g of entries) {
    lines.push('BEGIN:VEVENT', `UID:${g.id}@letsgather`, `SEQUENCE:${g.revision}`, `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(g.starts_at)}`, `DTEND:${stamp(g.ends_at)}`, `SUMMARY:${esc(g.title)}`);
    if (g.place) lines.push(`LOCATION:${esc(g.place)}`);
    if (g.note) lines.push(`DESCRIPTION:${esc(g.note)}`);
    lines.push(`URL:${APP_URL}${g.path}`, `STATUS:${g.cancelled_at ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export const icsResponse = (body: string, filename: string) =>
  new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
