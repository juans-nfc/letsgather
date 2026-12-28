'use server';

import { randomInt } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { sql } from '@/lib/db';
import {
  circlesOf, currentUser, endSession, gatheringByLink, guestRsvp, newGuestKey, requireGathering, requireMember,
  requireUser, startSession, type Circle,
} from '@/lib/auth';
import { cookieOptions } from '@/lib/env';
import { hash, newToken } from '@/lib/tokens';
import { canText, checkVerify, normalizePhone, sendText, startVerify, usesVerify } from '@/lib/sms';
import { isLang, type Key, type T } from '@/lib/i18n';
import { getLang, getT } from '@/lib/lang';
import { notify, type Message } from '@/lib/notify';
import { STEP, topUp, type Every } from '@/lib/series';
import { addDays, clockLabel, dayOf, longDate, timeOf, validZone, weekday } from '@/lib/time';
import { ART } from '@/components/art';
import type { TransactionSql } from 'postgres';

export type State = { error?: string; ok?: number };

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? '').trim().slice(0, max);
const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && addDays(s, 0) === s;
const isAnswer = (s: string) => s === 'in' || s === 'maybe' || s === 'no';
/** Send alerts after the page has answered, so nobody waits on them. */
const tell = (ids: string[], message: Message) => after(() => notify(ids, message).catch((e) => console.error('[notify]', e)));

/** A link that opens the app on the right group first. */
const goTo = (circleId: string, page: string) => `/go/${circleId}?to=${encodeURIComponent(page)}`;

const others = async (circleId: string, userId: string) =>
  (await sql`select user_id from members where circle_id = ${circleId} and user_id <> ${userId}`).map((r) => r.user_id as string);

/* ---------- Signing in ---------- */

export async function sendCode(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const phone = normalizePhone(text(fd, 'phone', 30));
  if (!phone) return { error: t('That number doesn’t look right. Use all 10 digits, like 509 555 0142.') };

  const h = await headers();
  // The last address is the one our own proxy added; earlier ones can be made up by the sender.
  const ip = h.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'direct';
  const [seen] = await sql`
    select count(*) filter (where phone = ${phone} and created_at > now() - interval '15 minutes')::int as phone,
           count(*) filter (where ip = ${ip} and created_at > now() - interval '1 hour')::int as ip,
           count(*) filter (where sent and created_at > now() - interval '1 hour')::int as everyone
    from login_codes`;
  if (seen.phone >= 4 || seen.ip >= 20 || seen.everyone >= 100) {
    return { error: t('Too many codes were asked for. Wait 15 minutes, then try again.') };
  }

  // Invite only: a new number needs an invite link, except for the very first person.
  const jar = await cookies();
  const join = jar.get('lg_join')?.value ?? '';
  const [ok] = await sql`
    select exists (select 1 from users where phone = ${phone})
        or exists (select 1 from circles where invite_token = ${join})
        or not exists (select 1 from users) as allowed`;
  const allowed = ok.allowed || process.env.OPEN_SIGNUP === 'true';

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await sql`insert into login_codes (phone, ip, code_hash, sent, expires_at)
    values (${phone}, ${ip}, ${usesVerify || !allowed ? null : hash(phone + code)}, ${allowed}, now() + interval '10 minutes')`;
  // The next page reads the same either way, so nobody can probe which numbers are members.
  if (allowed) {
    try {
      if (usesVerify) await startVerify(phone);
      else await sendText(phone, t('{code} is your Let’s Gather code. It works for 10 minutes.', { code }));
    } catch (error) {
      console.error('[login]', error);
      return { error: t('The text could not be sent. Check the number and try again.') };
    }
  }
  jar.set('lg_phone', phone, { ...cookieOptions, maxAge: 900 });
  redirect('/login/code');
}

export async function verifyCode(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const jar = await cookies();
  const phone = jar.get('lg_phone')?.value;
  if (!phone) redirect('/login');
  const code = text(fd, 'code', 12).replace(/\D/g, '');
  // Count the try before checking it, so parallel guesses can't slip past the limit.
  const [row] = await sql`
    update login_codes set attempts = attempts + 1
    where id = (select id from login_codes where phone = ${phone} order by created_at desc limit 1)
      and attempts < 5 and expires_at > now()
    returning id, code_hash, sent`;
  if (!row) return { error: t('That code has expired. Go back and ask for a new one.') };
  const good = row.sent && code.length >= 4 && (usesVerify ? await checkVerify(phone, code) : row.code_hash === hash(phone + code));
  if (!good) return { error: t('That code isn’t right. Check the newest text and try again.') };

  await sql`delete from login_codes where phone = ${phone}`;
  const [user] = await sql`
    insert into users (phone, feed_token, lang) values (${phone}, ${newToken()}, ${await getLang()})
    on conflict (phone) do update set lang = coalesce(users.lang, excluded.lang) returning id, name`;
  await startSession(user.id);
  jar.delete('lg_phone');
  if (user.name) await redeemInvite(user.id);
  redirect(user.name ? '/' : '/welcome');
}

/** Adds someone to the circle whose invite link they opened. */
async function redeemInvite(userId: string) {
  const jar = await cookies();
  const token = jar.get('lg_join')?.value;
  if (!token) return false;
  jar.delete('lg_join');
  const [circle] = await sql`select id, name from circles where invite_token = ${token}`;
  if (!circle) return false;
  const added = await sql`insert into members (circle_id, user_id) values (${circle.id}, ${userId}) on conflict do nothing returning 1`;
  jar.set('lg_circle', circle.id, { ...cookieOptions, maxAge: 400 * 86_400 });
  if (added.length) {
    const [u] = await sql`select name from users where id = ${userId}`;
    const ids = await others(circle.id, userId);
    tell(ids, (t) => ({ title: t('{name} joined {group}', { name: u.name, group: circle.name }), body: t('Say hi next time you gather.'), url: goTo(circle.id, '/people') }));
  }
  return true;
}

export async function acceptInvite(token: string) {
  const [circle] = await sql`select id from circles where invite_token = ${token}`;
  if (!circle) redirect(`/join/${encodeURIComponent(token)}`);
  (await cookies()).set('lg_join', token, { ...cookieOptions, maxAge: 86_400 });
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!user.name) redirect('/welcome');
  await redeemInvite(user.id);
  redirect('/');
}

export async function setLang(lang: string) {
  if (!isLang(lang)) return;
  (await cookies()).set('lg_lang', lang, { ...cookieOptions, maxAge: 400 * 86_400 });
  const user = await currentUser();
  if (user) await sql`update users set lang = ${lang} where id = ${user.id}`;
  revalidatePath('/', 'layout');
}

export async function signOut() {
  await endSession();
  redirect('/login');
}

/* ---------- You and your circles ---------- */

function readProfile(fd: FormData) {
  const name = text(fd, 'name', 40);
  const month = Number(fd.get('month')) || null;
  const day = Number(fd.get('day')) || null;
  if (!name) return { error: 'Add the name your people call you.' as const };
  if (Boolean(month) !== Boolean(day)) return { error: 'Pick both the month and the day, or leave both empty.' as const };
  if (month && day && (month > 12 || day > new Date(Date.UTC(2024, month, 0)).getUTCDate())) {
    return { error: 'That birthday isn’t a real date.' as const };
  }
  return { name, month, day };
}

export async function finishWelcome(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const user = await requireUser();
  const p = readProfile(fd);
  if (p.error) return { error: t(p.error) };
  const invited = Boolean((await cookies()).get('lg_join')?.value);
  const circleName = text(fd, 'circle', 40);
  const hasCircle = (await circlesOf(user.id)).length > 0;
  if (!invited && !hasCircle && !circleName) return { error: t('Give your group a name, like Family.') };
  await sql`update users set name = ${p.name!}, birth_month = ${p.month!}, birth_day = ${p.day!} where id = ${user.id}`;
  const joined = await redeemInvite(user.id);
  if (!joined && !hasCircle) {
    if (!circleName) return { error: t('That invite link was replaced. Ask for the new one.') };
    await makeCircle(user.id, circleName, text(fd, 'timezone', 60));
  }
  redirect('/');
}

const readArt = (fd: FormData) => {
  const art = text(fd, 'art', 20);
  return Object.hasOwn(ART, art) ? art : 'bonfire';
};

async function makeCircle(userId: string, name: string, zone: string, art = 'bonfire') {
  const timezone = zone && validZone(zone) ? zone : 'America/Los_Angeles';
  const id = await sql.begin(async (tx) => {
    const [c] = await tx`insert into circles (name, timezone, invite_token, art) values (${name}, ${timezone}, ${newToken(12)}, ${art}) returning id`;
    await tx`insert into members (circle_id, user_id, is_owner) values (${c.id}, ${userId}, true)`;
    return c.id as string;
  });
  (await cookies()).set('lg_circle', id, { ...cookieOptions, maxAge: 400 * 86_400 });
}

export async function createCircle(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const { user } = await requireMember();
  const name = text(fd, 'circle', 40);
  if (!name) return { error: t('Give the group a name.') };
  await makeCircle(user.id, name, text(fd, 'timezone', 60), readArt(fd));
  redirect('/');
}

/** Name and picture, for everyone in the group. */
export async function saveGroup(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const { circle } = await requireMember();
  const name = text(fd, 'circle', 40);
  if (!circle.is_owner) return { error: t('Only the person who runs the group can change this.') };
  if (!name) return { error: t('Give the group a name.') };
  await sql`update circles set name = ${name}, art = ${readArt(fd)} where id = ${circle.id}`;
  revalidatePath('/', 'layout');
  return { ok: Date.now() };
}

/** What this person calls the group. Nobody else sees it. */
export async function saveNickname(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const { user, circle } = await requireMember();
  await sql`update members set nickname = ${text(fd, 'nickname', 40) || null} where circle_id = ${circle.id} and user_id = ${user.id}`;
  revalidatePath('/', 'layout');
  return { ok: Date.now() };
}

export async function switchCircle(id: string, to?: '/people') {
  const { circles } = await requireMember();
  if (id === 'all' || circles.some((c) => c.id === id)) {
    (await cookies()).set('lg_circle', id, { ...cookieOptions, maxAge: 400 * 86_400 });
  }
  redirect(to === '/people' ? to : '/');
}

export async function saveProfile(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const { user } = await requireMember();
  const p = readProfile(fd);
  if (p.error) return { error: t(p.error) };
  const sms = canText ? fd.get('sms') === 'on' : user.sms_alerts;
  await sql`update users set name = ${p.name!}, birth_month = ${p.month!}, birth_day = ${p.day!}, sms_alerts = ${sms} where id = ${user.id}`;
  revalidatePath('/', 'layout');
  return { ok: Date.now() };
}

export async function resetInvite() {
  const { circle } = await requireMember();
  if (circle.is_owner) await sql`update circles set invite_token = ${newToken(12)} where id = ${circle.id}`;
  revalidatePath('/people');
}

export async function removeMember(userId: string) {
  const { user, circle } = await requireMember();
  if (!circle.is_owner || userId === user.id) return;
  await sql.begin(async (tx) => {
    await tx`delete from members where circle_id = ${circle.id} and user_id = ${userId}`;
    // The old link would let them straight back in.
    await tx`update circles set invite_token = ${newToken(12)} where id = ${circle.id}`;
  });
  revalidatePath('/people');
}

export async function leaveCircle() {
  const { user, circle } = await requireMember();
  await sql.begin(async (tx) => {
    await tx`delete from members where circle_id = ${circle.id} and user_id = ${user.id}`;
    // Someone always has to be in charge: the longest-standing member takes over.
    await tx`update members set is_owner = true
      where circle_id = ${circle.id}
        and not exists (select 1 from members where circle_id = ${circle.id} and is_owner)
        and user_id = (select user_id from members where circle_id = ${circle.id} order by joined_at limit 1)`;
  });
  (await cookies()).delete('lg_circle');
  redirect('/');
}

/* ---------- "I'm free" ---------- */

/** "today", or "on Friday", in the reader's language. */
const onDay = (day: string, today: string, t: T) => (day === today ? t('today') : t('on {day}', { day: weekday(day, t, 'long') }));

const isOpenDay = (day: string, today: string) => isDay(day) && day >= today && day <= addDays(today, 60);

/** Posts to one group, or to every group at once from "All my groups". */
async function postSignal(user: { id: string; name: string }, groups: Circle[], day: string, kind: string, from: string | null, until: string | null) {
  const told = new Set<string>([user.id]);
  let posted = false;
  for (const circle of groups) {
    const today = dayOf(new Date(), circle.timezone);
    if (!isOpenDay(day, today) || !['invite', 'host', 'busy'].includes(kind)) continue;
    const [row] = await sql`
      insert into signals (circle_id, user_id, day, kind, from_time, until_time, expires_at)
      values (${circle.id}, ${user.id}, ${day}, ${kind}, ${from}, ${until},
        ${until ? sql`(${day}::date + ${until}::time)` : sql`(${day}::date + 1)::timestamp`} at time zone ${circle.timezone})
      on conflict (circle_id, user_id, day) do update
        set kind = excluded.kind, from_time = excluded.from_time, until_time = excluded.until_time, expires_at = excluded.expires_at
      returning (xmax = 0) as fresh`;
    posted = true;
    // Only the first tap for a day sends an alert; changing your mind doesn't buzz everyone again.
    if (!row.fresh || kind === 'busy') continue;
    // When someone asked, the answers go to them and not to the whole group.
    const [ask] = await sql`select user_id from asks where circle_id = ${circle.id} and day = ${day}`;
    const ids = (ask && ask.user_id !== user.id ? [ask.user_id as string] : await others(circle.id, user.id)).filter((id) => !told.has(id));
    ids.forEach((id) => told.add(id));
    tell(ids, (t) => ({
      title: t(kind === 'host' ? '{name} can host {when}' : '{name} is free {when}', { name: user.name, when: onDay(day, today, t) }),
      body: [from && t('From {time}', { time: clockLabel(from, t) }), until && t('Until {time}', { time: clockLabel(until, t) })].filter(Boolean).join('. ') || circle.real_name,
      url: goTo(circle.id, `/?d=${day}`),
    }));
  }
  return posted;
}

/** The big buttons under the calendar. Tapping the one that's on turns it off. */
export async function tapSignal(kind: 'invite' | 'host' | 'busy', day: string, group: string | null) {
  const { user, scope } = await requireMember(group ?? undefined);
  if (!isDay(day)) return;
  const ids = scope.map((c) => c.id);
  const on = await sql`select circle_id from signals where circle_id in ${sql(ids)} and user_id = ${user.id} and day = ${day} and kind = ${kind} and expires_at > now()`;
  if (on.length === ids.length) await sql`delete from signals where circle_id in ${sql(ids)} and user_id = ${user.id} and day = ${day}`;
  else await postSignal(user, scope.filter((c) => !on.some((o) => o.circle_id === c.id)), day, kind, null, null);
  revalidatePath('/');
}

export async function saveSignal(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const from = text(fd, 'from', 5);
  const until = text(fd, 'until', 5);
  if ((from && !isTime(from)) || (until && !isTime(until))) return { error: t('Check the times.') };
  if (from && until && until <= from) return { error: t('The end time has to be later than the start.') };
  const day = text(fd, 'day', 10);
  const { user, circle, scope } = await requireMember();
  const now = new Date();
  if (until && day === dayOf(now, circle.timezone)) {
    const [p] = await sql`select ${until}::time <= (now() at time zone ${circle.timezone})::time as past`;
    if (p.past) return { error: t('That time has already passed today.') };
  }
  if (!(await postSignal(user, scope, day, text(fd, 'kind', 6), from || null, until || null))) return { error: t('Pick a day from today on.') };
  redirect(`/?d=${day}`);
}

/** "Who's free?" to everyone in the group, once for each day. */
export async function askAround(day: string) {
  const { user, scope } = await requireMember();
  const told = new Set<string>();
  for (const circle of scope) {
    const today = dayOf(new Date(), circle.timezone);
    if (!isOpenDay(day, today) || !(await others(circle.id, user.id)).length) continue;
    const asked = await sql`insert into asks (circle_id, user_id, day) values (${circle.id}, ${user.id}, ${day}) on conflict do nothing returning 1`;
    if (!asked.length) continue;
    // No need to bother people who already said.
    const ids = (await sql`select m.user_id from members m where m.circle_id = ${circle.id} and m.user_id <> ${user.id}
      and not exists (select 1 from signals s where s.circle_id = m.circle_id and s.user_id = m.user_id and s.day = ${day} and s.expires_at > now())`)
      .map((r) => r.user_id as string).filter((id) => !told.has(id));
    ids.forEach((id) => told.add(id));
    tell(ids, (t) => ({
      title: t('{name} asks: who’s free {when}?', { name: user.name, when: onDay(day, today, t) }),
      body: `${circle.real_name}. ${t('Tap to answer.')}`, url: goTo(circle.id, '/'),
    }));
  }
  revalidatePath('/');
}

/** "I'd come", to someone who said they can host. Tapping again takes it back. */
export async function tapTaker(group: string, hostId: string, day: string) {
  const { user, circle } = await requireMember(group);
  if (circle.id !== group || !isDay(day) || hostId === user.id) return;
  const off = await sql`delete from takers where circle_id = ${circle.id} and host_id = ${hostId} and day = ${day} and user_id = ${user.id} returning 1`;
  if (!off.length) {
    const on = await sql`insert into takers (circle_id, host_id, day, user_id)
      select circle_id, user_id, day, ${user.id} from signals
      where circle_id = ${circle.id} and user_id::text = ${hostId} and day = ${day} and kind = 'host' and expires_at > now()
      on conflict do nothing returning 1`;
    if (on.length) {
      const today = dayOf(new Date(), circle.timezone);
      tell([hostId], (t) => ({
        title: t('{name} would come {when}', { name: user.name, when: onDay(day, today, t) }),
        body: t('Tap to plan it.'), url: goTo(circle.id, `/new?day=${day}&with=${user.id}`),
      }));
    }
  }
  revalidatePath('/');
}

/* ---------- Gatherings ---------- */

/** Whole circle, or the picked people. Ids that aren't in the circle are dropped. */
async function readAudience(fd: FormData, circleId: string, hostId: string) {
  if (fd.get('audience') !== 'some') return { everyone: true, ids: await others(circleId, hostId) };
  const members = new Set(await others(circleId, hostId));
  const ids = fd.getAll('people').map(String).filter((id) => members.has(id));
  return ids.length ? { everyone: false, ids: [...new Set(ids)] } : { error: 'Pick at least one person, or invite everyone.' as const };
}


async function readGathering(fd: FormData, timezone: string) {
  const title = text(fd, 'title', 80);
  const day = text(fd, 'day', 10);
  const start = text(fd, 'start', 5);
  const end = text(fd, 'end', 5);
  if (!title) return { error: 'Give it a name, like Sunday dinner.' as const };
  if (!isDay(day) || !isTime(start) || !isTime(end)) return { error: 'Pick the day, and when it starts and ends.' as const };
  // An end time at or before the start means it runs past midnight.
  const endDay = end <= start ? addDays(day, 1) : day;
  const [t] = await sql<{ starts_at: Date; ends_at: Date }[]>`
    select (${day}::date + ${start}::time) at time zone ${timezone} as starts_at,
           (${endDay}::date + ${end}::time) at time zone ${timezone} as ends_at`;
  if (t.ends_at <= t.starts_at) return { error: 'Check the start and end times.' as const };
  return {
    value: {
      title, place: text(fd, 'place', 160), note: text(fd, 'note', 500),
      art: readArt(fd), starts_at: t.starts_at, ends_at: t.ends_at,
    },
  };
}

/** "Friday, January 8 at 7:00 PM" in the reader's language. */
const whenText = (d: Date, tz: string, t: T) => t('{date} at {time}', { date: longDate(d, tz, t), time: timeOf(d, tz, t) });
const everyText: Record<Every, Key> = { week: 'Every week', two: 'Every two weeks', month: 'Every month' };

export async function createGathering(_: State, fd: FormData): Promise<State> {
  const t = await getT();
  const group = text(fd, 'group', 40);
  const { user, circle } = await requireMember(group);
  if (group && circle.id !== group) return { error: t('You’re not in that group anymore.') };
  const r = await readGathering(fd, circle.timezone);
  if (!r.value) return { error: t(r.error) };
  const v = r.value;
  if (v.ends_at < new Date()) return { error: t('That time has already passed. Pick a later one.') };
  const who = await readAudience(fd, circle.id, user.id);
  if (!who.ids) return { error: t(who.error) };
  const repeat = text(fd, 'every', 5);
  const every = Object.hasOwn(STEP, repeat) ? (repeat as Every) : null;
  const id = await sql.begin(async (tx) => {
    if (every) {
      const [s] = await tx`
        insert into series (circle_id, host_id, every, local_start, local_end, title, place, note, art, everyone, invited)
        values (${circle.id}, ${user.id}, ${every}, ${v.starts_at} at time zone ${circle.timezone}, ${v.ends_at} at time zone ${circle.timezone},
          ${v.title}, ${v.place}, ${v.note}, ${v.art}, ${who.everyone}, ${who.everyone ? [] : who.ids}::uuid[]) returning id`;
      await topUp(tx, s.id);
      const [first] = await tx`select id from gatherings where series_id = ${s.id} order by series_n limit 1`;
      return first.id as string;
    }
    const [g] = await tx`insert into gatherings ${tx({ ...v, everyone: who.everyone, circle_id: circle.id, host_id: user.id, guest_token: newToken(12) })} returning id`;
    await tx`insert into rsvps (gathering_id, user_id, answer) values (${g.id}, ${user.id}, 'in')`;
    if (!who.everyone) await tx`insert into invited ${tx(who.ids.map((user_id) => ({ gathering_id: g.id as string, user_id })))}`;
    return g.id as string;
  });
  tell(who.ids, (t) => ({
    title: t('{name} invited you: {title}', { name: user.name, title: v.title }),
    body: whenText(v.starts_at, circle.timezone, t) + (every ? `. ${t(everyText[every])}` : ''), url: `/g/${id}`,
  }));
  redirect(`/g/${id}`);
}

const comingTo = async (gatheringId: string, except: string) =>
  (await sql`select user_id from rsvps where gathering_id = ${gatheringId} and user_id is not null and user_id <> ${except} and answer <> 'no'`)
    .map((r) => r.user_id as string);

/** Sets who may see some gatherings. Someone taken off no longer counts, and what they were bringing is needed again. */
async function setAudience(tx: TransactionSql, gatherings: string[], who: { everyone: boolean; ids: string[] }, hostId: string) {
  await tx`delete from invited where gathering_id in ${tx(gatherings)}`;
  if (who.everyone) return;
  await tx`insert into invited ${tx(gatherings.flatMap((gathering_id) => who.ids.map((user_id) => ({ gathering_id, user_id }))))}`;
  await tx`delete from rsvps where gathering_id in ${tx(gatherings)} and user_id is not null and user_id <> ${hostId} and user_id not in ${tx(who.ids)}`;
}

export async function updateGathering(id: string, _: State, fd: FormData): Promise<State> {
  const t = await getT();
  const { user, g, isHost } = await requireGathering(id);
  if (!isHost) return { error: t('Only the host can change this.') };
  const r = await readGathering(fd, g.timezone);
  if (!r.value) return { error: t(r.error) };
  const v = r.value;
  const who = await readAudience(fd, g.circle_id, user.id);
  if (!who.ids) return { error: t(who.error) };
  const audience = { everyone: who.everyone, ids: who.ids };
  const later = Boolean(g.every && !g.over && fd.get('scope') === 'later');
  if (later && v.ends_at < new Date()) return { error: t('That time has already passed. Pick a later one.') };
  const moved = +v.starts_at !== +g.starts_at || v.place !== g.place;
  const added = await sql.begin(async (tx) => {
    const before = new Set((await tx`select m.user_id from gatherings g join members m on m.circle_id = g.circle_id
      where g.id = ${id} and can_see(g, m.user_id)`).map((m) => m.user_id as string));
    await tx`update gatherings set ${tx({ ...v, everyone: who.everyone })}, revision = revision + 1,
      reminded_at = case when starts_at = ${v.starts_at} then reminded_at end where id = ${id}`;
    await setAudience(tx, [id], audience, user.id);
    if (later) {
      // This date becomes the new starting point, and every later one is counted from it.
      const n = g.series_n!;
      const series = g.series_id!;
      await tx`select 1 from series where id = ${series} for update`;
      await tx`update series set local_start = ${v.starts_at} at time zone ${g.timezone}, local_end = ${v.ends_at} at time zone ${g.timezone},
        title = ${v.title}, place = ${v.place}, note = ${v.note}, art = ${v.art}, everyone = ${who.everyone},
        invited = ${who.everyone ? [] : audience.ids}::uuid[], next_n = next_n - ${n} where id = ${series}`;
      await tx`update gatherings set series_n = series_n - ${n} where series_id = ${series}`;
      const step = STEP[g.every!];
      const rest = await tx`
        update gatherings g set title = s.title, place = s.place, note = s.note, art = s.art, everyone = s.everyone, revision = revision + 1, reminded_at = null,
          starts_at = (s.local_start + g.series_n * ${step}::interval) at time zone ${g.timezone},
          ends_at = (s.local_start + g.series_n * ${step}::interval + (s.local_end - s.local_start)) at time zone ${g.timezone}
        from series s where s.id = g.series_id and s.id = ${series} and g.series_n > 0 and g.cancelled_at is null returning g.id`;
      if (rest.length) await setAudience(tx, rest.map((x) => x.id as string), audience, user.id);
      await topUp(tx, series);
    }
    return audience.ids.filter((m) => !before.has(m));
  });
  if (added.length && !g.cancelled_at && v.ends_at > new Date()) {
    tell(added, (t) => ({
      title: t('{name} invited you: {title}', { name: user.name, title: v.title }), body: whenText(v.starts_at, g.timezone, t), url: `/g/${id}`,
    }));
  }
  if (moved && !g.cancelled_at) {
    tell((await comingTo(id, user.id)).filter((m) => !added.includes(m)), (t) => ({
      title: t('{title} changed', { title: v.title }),
      body: t('Now {when}', { when: whenText(v.starts_at, g.timezone, t) }) + (v.place ? `, ${v.place}` : ''), url: `/g/${id}`,
    }));
  }
  redirect(`/g/${id}`);
}

export async function cancelGathering(id: string) {
  const { user, g, isHost } = await requireGathering(id);
  if (!isHost || g.over || g.cancelled_at) return;
  await sql`update gatherings set cancelled_at = now(), revision = revision + 1 where id = ${id}`;
  tell(await comingTo(id, user.id), (t) => ({
    title: t('{title} is off', { title: g.title }), body: t('{name} cancelled it: {when}', { name: user.name, when: whenText(g.starts_at, g.timezone, t) }), url: `/g/${id}`,
  }));
  redirect(`/g/${id}`);
}

/** This date stays. The ones after it go away. */
export async function stopRepeating(id: string) {
  const { user, g, isHost } = await requireGathering(id);
  if (!isHost || !g.every) return;
  const coming = await sql.begin(async (tx) => {
    await tx`update series set stopped_at = now() where id = ${g.series_id}`;
    const ids = (await tx`select distinct r.user_id from rsvps r join gatherings x on x.id = r.gathering_id
      where x.series_id = ${g.series_id} and x.series_n >= ${g.series_n} and r.user_id is not null and r.user_id <> ${user.id} and r.answer <> 'no'`).map((r) => r.user_id as string);
    await tx`delete from gatherings x where x.series_id = ${g.series_id} and x.series_n > ${g.series_n} and x.starts_at > now()
      and not exists (select 1 from photos p where p.gathering_id = x.id)`;
    return ids;
  });
  tell(coming, (t) => ({ title: t('{title} won’t repeat anymore', { title: g.title }), body: t('The last one is {when}', { when: whenText(g.starts_at, g.timezone, t) }), url: `/g/${id}` }));
  redirect(`/g/${id}`);
}

const answerWords: Record<string, Key> = { in: '{name} is coming', maybe: '{name} might come', no: '{name} can’t make it' };

export async function answer(id: string, value: string, size: number) {
  const { user, g, isHost } = await requireGathering(id);
  if (!isAnswer(value) || g.over || g.cancelled_at) return;
  const party = Math.min(20, Math.max(1, Math.trunc(size) || 1));
  const [old] = await sql`select answer from rsvps where gathering_id = ${id} and user_id = ${user.id}`;
  await sql`insert into rsvps (gathering_id, user_id, answer, party_size) values (${id}, ${user.id}, ${value}, ${party})
    on conflict (gathering_id, user_id) do update set answer = excluded.answer, party_size = excluded.party_size`;
  if (value === 'no') await dropItems(sql`select id from rsvps where gathering_id = ${id} and user_id = ${user.id}`);
  if (!isHost && old?.answer !== value) {
    tell([g.host_id], (t) => ({ title: t(answerWords[value], { name: user.name }), body: `${g.title}, ${longDate(g.starts_at, g.timezone, t)}`, url: `/g/${id}` }));
  }
  revalidatePath(`/g/${id}`);
}

/** Someone who isn't coming can't bring the ice. */
const dropItems = (rsvp: ReturnType<typeof sql>) => sql`update items set rsvp_id = null where rsvp_id in (${rsvp})`;

export async function addItem(id: string, _: State, fd: FormData): Promise<State> {
  const t = await getT();
  const { g } = await requireGathering(id);
  const label = text(fd, 'label', 60);
  if (!label) return { error: t('Type what’s needed, like ice.') };
  if (g.over || g.cancelled_at) return {};
  const [n] = await sql`select count(*)::int as n from items where gathering_id = ${id}`;
  if (n.n >= 60) return { error: t('That’s a long list. Remove something first.') };
  await sql`insert into items (gathering_id, label) values (${id}, ${label})`;
  revalidatePath(`/g/${id}`);
  return { ok: Date.now() };
}

export async function removeItem(id: string, itemId: string) {
  const { isHost } = await requireGathering(id);
  if (isHost) await sql`delete from items where gathering_id = ${id} and id = ${itemId}`;
  revalidatePath(`/g/${id}`);
}

/** Take something off the list, or hand it back. Taking it also says you're coming. */
export async function claimItem(id: string, itemId: string) {
  const { user, g } = await requireGathering(id);
  if (g.over || g.cancelled_at) return;
  const [mine] = await sql`
    insert into rsvps (gathering_id, user_id, answer) values (${id}, ${user.id}, 'in')
    on conflict (gathering_id, user_id) do update set answer = case when rsvps.answer = 'no' then 'in' else rsvps.answer end
    returning id`;
  await toggleItem(id, itemId, mine.id);
  revalidatePath(`/g/${id}`);
}

const toggleItem = (gatheringId: string, itemId: string, rsvpId: string) => sql`
  update items set rsvp_id = case when rsvp_id = ${rsvpId} then null else ${rsvpId}::uuid end
  where gathering_id = ${gatheringId} and id = ${itemId} and (rsvp_id is null or rsvp_id = ${rsvpId})`;

export async function addComment(id: string, _: State, fd: FormData): Promise<State> {
  const t = await getT();
  const { user, g } = await requireGathering(id);
  const body = text(fd, 'body', 1000);
  if (!body) return { error: t('Type a comment first.') };
  await sql`insert into comments (gathering_id, user_id, body) values (${id}, ${user.id}, ${body})`;
  const talking = await sql`
    select distinct c.user_id from comments c join gatherings g on g.id = c.gathering_id
    where g.id = ${id} and can_see(g, c.user_id)`;
  const ids = new Set([g.host_id, ...talking.map((r) => r.user_id as string)]);
  ids.delete(user.id);
  tell([...ids], () => ({ title: `${user.name}: ${g.title}`, body: body.slice(0, 140), url: `/g/${id}` }));
  revalidatePath(`/g/${id}`);
  return { ok: Date.now() };
}

export async function removeComment(id: string, commentId: string) {
  const { user, isHost } = await requireGathering(id);
  await sql`delete from comments where gathering_id = ${id} and id = ${commentId} and (user_id = ${user.id} or ${isHost})`;
  revalidatePath(`/g/${id}`);
}

/* ---------- Guests with the link, no account ---------- */

export async function guestAnswer(token: string, _: State, fd: FormData): Promise<State> {
  const t = await getT();
  const g = await gatheringByLink(token);
  if (!g) return { error: t('This invitation no longer exists.') };
  if (g.cancelled_at || g.over) return { error: t('This gathering isn’t taking answers anymore.') };
  const name = text(fd, 'name', 40);
  const value = text(fd, 'answer', 5);
  if (!name) return { error: t('Add your name so the host knows who’s coming.') };
  if (!isAnswer(value)) return { error: t('Tap one of the answers.') };
  const size = Math.min(20, Math.max(1, Math.trunc(Number(fd.get('size'))) || 1));
  const old = await guestRsvp(g.id);
  if (old) {
    await sql`update rsvps set guest_name = ${name}, answer = ${value}, party_size = ${size} where id = ${old.id}`;
    if (value === 'no') await dropItems(sql`select id from rsvps where id = ${old.id}`);
  } else {
    const [n] = await sql`select count(*)::int as n from rsvps where gathering_id = ${g.id} and user_id is null`;
    if (n.n >= 200) return { error: t('The guest list is full. Text the host directly.') };
    await sql`insert into rsvps (gathering_id, guest_name, guest_key_hash, answer, party_size)
      values (${g.id}, ${name}, ${await newGuestKey(g.id)}, ${value}, ${size})`;
  }
  if (old?.answer !== value) {
    tell([g.host_id], (t) => ({
      title: t(answerWords[value], { name }), body: value === 'in' && size > 1 ? t('{title}, party of {n}', { title: g.title, n: size }) : g.title, url: `/g/${g.id}`,
    }));
  }
  revalidatePath(`/i/${token}`);
  return { ok: Date.now() };
}

export async function guestClaim(token: string, itemId: string) {
  const g = await gatheringByLink(token);
  const guest = g && (await guestRsvp(g.id));
  if (!g || !guest || guest.answer === 'no' || g.over || g.cancelled_at) return;
  await toggleItem(g.id, itemId, guest.id);
  revalidatePath(`/i/${token}`);
}
