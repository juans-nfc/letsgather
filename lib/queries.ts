import { sql } from './db';
import type { Photo } from '@/components/photos';

export type Listed = {
  id: string; circle_id: string; timezone: string; title: string; place: string; art: string; starts_at: Date; ends_at: Date;
  host_name: string; cancelled_at: Date | null; series_id: string | null; every: 'week' | 'two' | 'month' | null; going: number; mine: string | null;
};

const listed = (userId: string) => sql`
  select g.id, g.circle_id, c.timezone, g.title, g.place, g.art, g.starts_at, g.ends_at, g.cancelled_at, h.name as host_name, g.series_id,
    (select every from series where id = g.series_id and stopped_at is null) as every,
    (select coalesce(sum(party_size), 0)::int from rsvps where gathering_id = g.id and answer = 'in') as going,
    (select answer from rsvps where gathering_id = g.id and user_id = ${userId}) as mine`;
const from = () => sql`from gatherings g join circles c on c.id = g.circle_id join users h on h.id = g.host_id`;

export const upcoming = (circles: string[], userId: string) => sql<Listed[]>`
  ${listed(userId)} ${from()}
  where g.circle_id in ${sql(circles)} and can_see(g, ${userId}) and g.ends_at > now() order by g.starts_at`;

/** Everything that starts between two days, by each group's own clock. */
export const inRange = (circles: string[], userId: string, first: string, last: string) => sql<Listed[]>`
  ${listed(userId)} ${from()}
  where g.circle_id in ${sql(circles)} and can_see(g, ${userId})
    and (g.starts_at at time zone c.timezone)::date between ${first} and ${last} order by g.starts_at`;

export const past = (circles: string[], userId: string) => sql<(Listed & { photos: number; cover: string[] })[]>`
  ${listed(userId)},
    (select count(*)::int from photos where gathering_id = g.id and status = 'ready') as photos,
    array(select id::text from photos where gathering_id = g.id and status = 'ready' order by created_at limit 3) as cover
  ${from()}
  where g.circle_id in ${sql(circles)} and can_see(g, ${userId}) and g.ends_at <= now() and g.cancelled_at is null
    -- A repeating date nobody took part in is just an empty page.
    and (g.series_id is null or exists (select 1 from photos where gathering_id = g.id)
      or (select count(*) from rsvps where gathering_id = g.id and answer <> 'no') > 1)
  order by g.starts_at desc limit 200`;

export type Person = { id: string; name: string; photo: string | null };
export const peopleIn = (circles: string[], except: string) => sql<Person[]>`
  select distinct u.id, u.name, u.photo from members m join users u on u.id = m.user_id
  where m.circle_id in ${sql(circles)} and u.id <> ${except} order by u.name`;

export const invitedTo = (gatheringId: string) => sql<Person[]>`
  select u.id, u.name, u.photo from invited i join users u on u.id = i.user_id where i.gathering_id = ${gatheringId} order by u.name`;

export type Rsvp = { id: string; user_id: string | null; name: string; photo: string | null; answer: string; party_size: number };
export const rsvpsOf = (gatheringId: string) => sql<Rsvp[]>`
  select r.id, r.user_id, coalesce(u.name, r.guest_name) as name, u.photo, r.answer, r.party_size
  from rsvps r left join users u on u.id = r.user_id where r.gathering_id = ${gatheringId} order by r.created_at`;

export type Item = { id: string; label: string; rsvp_id: string | null; who: string | null };
export const itemsOf = (gatheringId: string) => sql<Item[]>`
  select i.id, i.label, i.rsvp_id, coalesce(u.name, r.guest_name) as who
  from items i left join rsvps r on r.id = i.rsvp_id left join users u on u.id = r.user_id
  where i.gathering_id = ${gatheringId} order by i.created_at`;

export async function photosOf(gatheringId: string, viewer: { userId?: string; rsvpId?: string; isHost?: boolean }): Promise<Photo[]> {
  const rows = await sql`
    select p.id, p.kind, p.status, p.user_id, p.rsvp_id, coalesce(u.name, r.guest_name) as by
    from photos p left join users u on u.id = p.user_id left join rsvps r on r.id = p.rsvp_id
    where p.gathering_id = ${gatheringId} order by p.created_at`;
  return rows.map((p) => ({
    id: p.id, kind: p.kind, status: p.status, by: p.by,
    mine: Boolean(viewer.isHost || (viewer.userId && p.user_id === viewer.userId) || (viewer.rsvpId && p.rsvp_id === viewer.rsvpId)),
  }));
}
