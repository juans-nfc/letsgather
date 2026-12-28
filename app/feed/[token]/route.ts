import { sql } from '@/lib/db';
import type { Gathering } from '@/lib/auth';
import { calendar, icsResponse } from '@/lib/ics';

/** The private calendar a member's phone checks by itself. Gatherings they declined are left out. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/, '');
  const [user] = await sql`select id from users where feed_token = ${token}`;
  if (!user) return new Response('Not found', { status: 404 });
  const rows = await sql<Gathering[]>`
    select g.* from gatherings g
    left join rsvps r on r.gathering_id = g.id and r.user_id = ${user.id}
    where can_see(g, ${user.id}) and g.starts_at > now() - interval '1 year' and r.answer is distinct from 'no' order by g.starts_at`;
  return icsResponse(calendar("Let's Gather", rows.map((g) => ({ ...g, path: `/g/${g.id}` }))), 'lets-gather.ics');
}
