import { sql } from './db';
import type { Photo } from '@/components/photos';

export type Listed = {
  id: string; title: string; place: string; art: string; starts_at: Date; ends_at: Date; host_name: string;
  cancelled_at: Date | null; going: number; mine: string | null;
};

const listed = (userId: string) => sql`
  select g.id, g.title, g.place, g.art, g.starts_at, g.ends_at, g.cancelled_at, h.name as host_name,
    (select coalesce(sum(party_size), 0)::int from rsvps where gathering_id = g.id and answer = 'in') as going,
    (select answer from rsvps where gathering_id = g.id and user_id = ${userId}) as mine`;

export const upcoming = (circleId: string, userId: string) => sql<Listed[]>`
  ${listed(userId)} from gatherings g join users h on h.id = g.host_id
  where g.circle_id = ${circleId} and can_see(g, ${userId}) and g.ends_at > now() order by g.starts_at`;

/** Everything that starts between two days, as the circle's own clock sees them. */
export const inRange = (circleId: string, userId: string, from: string, to: string, tz: string) => sql<Listed[]>`
  ${listed(userId)} from gatherings g join users h on h.id = g.host_id
  where g.circle_id = ${circleId} and can_see(g, ${userId})
    and (g.starts_at at time zone ${tz})::date between ${from} and ${to} order by g.starts_at`;

export const past = (circleId: string, userId: string) => sql<(Listed & { photos: number; cover: string[] })[]>`
  ${listed(userId)},
    (select count(*)::int from photos where gathering_id = g.id) as photos,
    array(select id::text from photos where gathering_id = g.id order by created_at limit 3) as cover
  from gatherings g join users h on h.id = g.host_id
  where g.circle_id = ${circleId} and can_see(g, ${userId}) and g.ends_at <= now() and g.cancelled_at is null order by g.starts_at desc limit 200`;

export const peopleIn = (circleId: string, except: string) => sql<{ id: string; name: string }[]>`
  select u.id, u.name from members m join users u on u.id = m.user_id
  where m.circle_id = ${circleId} and u.id <> ${except} order by u.name`;

export const invitedTo = (gatheringId: string) => sql<{ id: string; name: string }[]>`
  select u.id, u.name from invited i join users u on u.id = i.user_id where i.gathering_id = ${gatheringId} order by u.name`;

export type Rsvp = { id: string; user_id: string | null; name: string; answer: string; party_size: number };
export const rsvpsOf = (gatheringId: string) => sql<Rsvp[]>`
  select r.id, r.user_id, coalesce(u.name, r.guest_name) as name, r.answer, r.party_size
  from rsvps r left join users u on u.id = r.user_id where r.gathering_id = ${gatheringId} order by r.created_at`;

export type Item = { id: string; label: string; rsvp_id: string | null; who: string | null };
export const itemsOf = (gatheringId: string) => sql<Item[]>`
  select i.id, i.label, i.rsvp_id, coalesce(u.name, r.guest_name) as who
  from items i left join rsvps r on r.id = i.rsvp_id left join users u on u.id = r.user_id
  where i.gathering_id = ${gatheringId} order by i.created_at`;

export async function photosOf(gatheringId: string, viewer: { userId?: string; rsvpId?: string; isHost?: boolean }): Promise<Photo[]> {
  const rows = await sql`
    select p.id, p.width, p.height, p.user_id, p.rsvp_id, coalesce(u.name, r.guest_name, 'someone') as by
    from photos p left join users u on u.id = p.user_id left join rsvps r on r.id = p.rsvp_id
    where p.gathering_id = ${gatheringId} order by p.created_at`;
  return rows.map((p) => ({
    id: p.id, width: p.width, height: p.height, by: p.by,
    mine: Boolean(viewer.isHost || (viewer.userId && p.user_id === viewer.userId) || (viewer.rsvpId && p.rsvp_id === viewer.rsvpId)),
  }));
}
