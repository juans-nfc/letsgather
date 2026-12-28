import { cookies } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { cache } from 'react';
import { sql } from './db';
import { cookieOptions } from './env';
import { hash, newToken } from './tokens';

const SESSION_DAYS = 180;

export type User = {
  id: string; phone: string; name: string | null; birth_month: number | null; birth_day: number | null;
  sms_alerts: boolean; feed_token: string; lang: 'en' | 'es' | null; photo: string | null;
};
/** name is what this person sees (their own nickname if they set one); real_name is what everyone sees. */
export type Circle = {
  id: string; name: string; real_name: string; nickname: string | null; art: string; size: number; timezone: string; invite_token: string; is_owner: boolean;
};

export async function startSession(userId: string) {
  const token = newToken(32);
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${hash(token)}, ${userId}, now() + ${`${SESSION_DAYS} days`}::interval)`;
  (await cookies()).set('lg_session', token, { ...cookieOptions, maxAge: SESSION_DAYS * 86_400 });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get('lg_session')?.value;
  if (token) await sql`delete from sessions where token_hash = ${hash(token)}`;
  jar.delete('lg_session');
  jar.delete('lg_circle');
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get('lg_session')?.value;
  if (!token) return null;
  const [user] = await sql<User[]>`
    select u.id, u.phone, u.name, u.birth_month, u.birth_day, u.sms_alerts, u.feed_token, u.lang, u.photo
    from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${hash(token)} and s.expires_at > now()`;
  return user ?? null;
});

export const circlesOf = cache((userId: string) =>
  sql<Circle[]>`
    select c.id, coalesce(m.nickname, c.name) as name, c.name as real_name, m.nickname, c.art, c.timezone, c.invite_token, m.is_owner,
      (select count(*)::int from members where circle_id = c.id) as size
    from members m join circles c on c.id = m.circle_id
    where m.user_id = ${userId} order by m.joined_at`,
);

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect('/login');
  return user;
}

/** The signed-in person and the group they are looking at. With "All my groups" on, scope holds every one. */
export async function requireMember(only?: string) {
  const user = await requireUser();
  const circles = await circlesOf(user.id);
  if (!user.name || !circles.length) redirect('/welcome');
  const chosen = only || (await cookies()).get('lg_circle')?.value;
  const all = chosen === 'all' && circles.length > 1;
  const circle = circles.find((c) => c.id === chosen) ?? circles[0];
  return { user: user as User & { name: string }, circle, circles, all, scope: all ? circles : [circle] };
}

const isUuid = (s: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);

export type Gathering = {
  id: string; circle_id: string; host_id: string; host_name: string; title: string; place: string; note: string;
  art: string; starts_at: Date; ends_at: Date; guest_token: string; revision: number; cancelled_at: Date | null;
  everyone: boolean; timezone: string; circle_name: string; circle_art: string; series_id: string | null; series_n: number | null; every: 'week' | 'two' | 'month' | null; started: boolean; over: boolean;
};

const gatheringColumns = () => sql`
  g.id, g.circle_id, g.host_id, h.name as host_name, g.title, g.place, g.note, g.art, g.starts_at, g.ends_at,
  g.guest_token, g.revision, g.cancelled_at, g.everyone, c.timezone, c.name as circle_name, c.art as circle_art, g.series_id, g.series_n,
  (select every from series where id = g.series_id and stopped_at is null) as every,
  g.starts_at <= now() as started, g.ends_at <= now() as over`;

/** A gathering, but only for someone who was invited to it. */
export async function requireGathering(id: string) {
  const user = await requireUser();
  if (!isUuid(id)) notFound();
  const [g] = await sql<Gathering[]>`
    select ${gatheringColumns()} from gatherings g
    join circles c on c.id = g.circle_id join users h on h.id = g.host_id
    where g.id = ${id} and can_see(g, ${user.id})`;
  if (!g) notFound();
  return { user: user as User & { name: string }, g, isHost: g.host_id === user.id };
}

export async function gatheringByLink(token: string) {
  const [g] = await sql<Gathering[]>`
    select ${gatheringColumns()} from gatherings g
    join circles c on c.id = g.circle_id join users h on h.id = g.host_id
    where g.guest_token = ${token}`;
  return g ?? null;
}

const guestCookie = (gatheringId: string) => `lg_guest_${gatheringId}`;

/** The answer a guest gave earlier from this same phone, if any. */
export async function guestRsvp(gatheringId: string) {
  const key = (await cookies()).get(guestCookie(gatheringId))?.value;
  if (!key) return null;
  const [r] = await sql<{ id: string; guest_name: string; answer: string; party_size: number }[]>`
    select id, guest_name, answer, party_size from rsvps
    where gathering_id = ${gatheringId} and guest_key_hash = ${hash(key)}`;
  return r ?? null;
}

export async function newGuestKey(gatheringId: string) {
  const key = newToken();
  (await cookies()).set(guestCookie(gatheringId), key, { ...cookieOptions, maxAge: 400 * 86_400 });
  return hash(key);
}

/** Who may see or add photos: invited members, or a guest who answered. */
export async function photoAccess(gatheringId: string) {
  if (!isUuid(gatheringId)) return null;
  const user = await currentUser();
  if (user) {
    const [m] = await sql`select 1 from gatherings g where g.id = ${gatheringId} and can_see(g, ${user.id})`;
    if (m) return { userId: user.id, rsvpId: null };
  }
  const guest = await guestRsvp(gatheringId);
  return guest ? { userId: null, rsvpId: guest.id } : null;
}
