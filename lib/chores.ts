import { sql } from './db';
import { notify } from './notify';
import { timeOf } from './time';

/** Runs every five minutes: day-before reminders, and clearing out expired rows. */
export async function runChores() {
  const due = await sql`
    update gatherings g set reminded_at = now()
    from circles c
    where c.id = g.circle_id and g.cancelled_at is null and g.reminded_at is null
      and g.starts_at between now() + interval '1 hour' and now() + interval '24 hours'
      and g.created_at < g.starts_at - interval '26 hours'
    returning g.id, g.title, g.place, g.starts_at, c.timezone,
      (g.starts_at at time zone c.timezone)::date = (now() at time zone c.timezone)::date as today`;
  for (const g of due) {
    const going = await sql`select user_id from rsvps r join gatherings g on g.id = r.gathering_id
      where g.id = ${g.id} and r.answer <> 'no' and can_see(g, r.user_id)`;
    await notify(going.map((r) => r.user_id), {
      title: `${g.title} is ${g.today ? 'today' : 'tomorrow'}`,
      body: `${timeOf(g.starts_at, g.timezone)}${g.place ? `, ${g.place}` : ''}`,
      url: `/g/${g.id}`,
    });
  }
  await sql`delete from asks where day < now() - interval '2 days'`;
  await sql`delete from sessions where expires_at < now()`;
  await sql`delete from login_codes where created_at < now() - interval '2 days'`;
  await sql`delete from signals where expires_at < now() - interval '2 days'`;
}
