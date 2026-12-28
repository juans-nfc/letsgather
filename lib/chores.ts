import { rm } from 'node:fs/promises';
import { sql } from './db';
import { notify } from './notify';
import { sourcePath } from './photos';
import { topUpAll } from './series';
import { timeOf } from './time';
import { convertWaiting } from './videos';

/** Runs every five minutes: reminders, repeating gatherings, waiting videos, and clearing out what has expired. */
export async function runChores() {
  void convertWaiting().catch((e) => console.error('[video]', e));
  await topUpAll();
  const due = await sql`
    update gatherings g set reminded_at = now()
    from circles c
    where c.id = g.circle_id and g.cancelled_at is null and g.reminded_at is null
      and g.starts_at between now() + interval '1 hour' and now() + interval '24 hours'
      and g.created_at < g.starts_at - interval '26 hours'
    returning g.id, g.title, g.place, g.starts_at, c.timezone,
      (g.starts_at at time zone c.timezone)::date = (now() at time zone c.timezone)::date as today`;
  for (const g of due) {
    // For a repeating one, people who haven't answered this date are reminded too: nobody else asked them.
    const who = await sql`
      select m.user_id from gatherings g join members m on m.circle_id = g.circle_id
      left join rsvps r on r.gathering_id = g.id and r.user_id = m.user_id
      where g.id = ${g.id} and can_see(g, m.user_id) and (r.answer in ('in', 'maybe') or (r.answer is null and g.series_id is not null))`;
    await notify(who.map((r) => r.user_id), (t) => ({
      title: t(g.today ? '{title} is today' : '{title} is tomorrow', { title: g.title }),
      body: `${timeOf(g.starts_at, g.timezone, t)}${g.place ? `, ${g.place}` : ''}`,
      url: `/g/${g.id}`,
    }));
  }
  await sql`delete from asks where day < now() - interval '2 days'`;
  await sql`delete from sessions where expires_at < now()`;
  await sql`delete from login_codes where created_at < now() - interval '2 days'`;
  await sql`delete from signals where expires_at < now() - interval '2 days'`;
  for (const u of await sql`delete from uploads where created_at < now() - interval '1 day' returning id`) await rm(sourcePath(u.id), { force: true });
}
