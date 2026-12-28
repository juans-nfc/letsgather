'use server';

import { randomInt } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { sql } from '@/lib/db';
import {
  circlesOf, currentUser, endSession, gatheringByLink, guestRsvp, newGuestKey, requireGathering, requireMember,
  requireUser, startSession,
} from '@/lib/auth';
import { cookieOptions } from '@/lib/env';
import { hash, newToken } from '@/lib/tokens';
import { canText, checkVerify, normalizePhone, sendText, startVerify, usesVerify } from '@/lib/sms';
import { notify, type Alert } from '@/lib/notify';
import { addDays, clockLabel, dayOf, longDate, timeOf, validZone, weekday } from '@/lib/time';
import { ART } from '@/components/art';

export type State = { error?: string; ok?: number };

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? '').trim().slice(0, max);
const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && addDays(s, 0) === s;
const isAnswer = (s: string) => s === 'in' || s === 'maybe' || s === 'no';
/** Send alerts after the page has answered, so nobody waits on them. */
const tell = (ids: string[], alert: Alert) => after(() => notify(ids, alert).catch((e) => console.error('[notify]', e)));

/** A link that opens the app on the right group first. */
const goTo = (circleId: string, page: string) => `/go/${circleId}?to=${encodeURIComponent(page)}`;

const others = async (circleId: string, userId: string) =>
  (await sql`select user_id from members where circle_id = ${circleId} and user_id <> ${userId}`).map((r) => r.user_id as string);

/* ---------- Signing in ---------- */

export async function sendCode(_: State, fd: FormData): Promise<State> {
  const phone = normalizePhone(text(fd, 'phone', 30));
  if (!phone) return { error: 'That number doesn’t look right. Use all 10 digits, like 509 555 0142.' };

  const h = await headers();
  // The last address is the one our own proxy added; earlier ones can be made up by the sender.
  const ip = h.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'direct';
  const [seen] = await sql`
    select count(*) filter (where phone = ${phone} and created_at > now() - interval '15 minutes')::int as phone,
           count(*) filter (where ip = ${ip} and created_at > now() - interval '1 hour')::int as ip,
           count(*) filter (where sent and created_at > now() - interval '1 hour')::int as everyone
    from login_codes`;
  if (seen.phone >= 4 || seen.ip >= 20 || seen.everyone >= 100) {
    return { error: 'Too many codes were asked for. Wait 15 minutes, then try again.' };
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
      else await sendText(phone, `${code} is your Let's Gather code. It works for 10 minutes.`);
    } catch (error) {
      console.error('[login]', error);
      return { error: 'The text could not be sent. Check the number and try again.' };
    }
  }
  jar.set('lg_phone', phone, { ...cookieOptions, maxAge: 900 });
  redirect('/login/code');
}

export async function verifyCode(_: State, fd: FormData): Promise<State> {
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
  if (!row) return { error: 'That code has expired. Go back and ask for a new one.' };
  const good = row.sent && code.length >= 4 && (usesVerify ? await checkVerify(phone, code) : row.code_hash === hash(phone + code));
  if (!good) return { error: 'That code isn’t right. Check the newest text and try again.' };

  await sql`delete from login_codes where phone = ${phone}`;
  const [user] = await sql`
    insert into users (phone, feed_token) values (${phone}, ${newToken()})
    on conflict (phone) do update set phone = excluded.phone returning id, name`;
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
    tell(ids, { title: `${u.name} joined ${circle.name}`, body: 'Say hi next time you gather.', url: goTo(circle.id, '/people') });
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

export async function signOut() {
  await endSession();
  redirect('/login');
}

/* ---------- You and your circles ---------- */

function readProfile(fd: FormData) {
  const name = text(fd, 'name', 40);
  const month = Number(fd.get('month')) || null;
  const day = Number(fd.get('day')) || null;
  if (!name) return { error: 'Add the name your people call you.' };
  if (Boolean(month) !== Boolean(day)) return { error: 'Pick both the month and the day, or leave both empty.' };
  if (month && day && (month > 12 || day > new Date(Date.UTC(2024, month, 0)).getUTCDate())) {
    return { error: 'That birthday isn’t a real date.' };
  }
  return { name, month, day };
}

export async function finishWelcome(_: State, fd: FormData): Promise<State> {
  const user = await requireUser();
  const p = readProfile(fd);
  if (p.error) return { error: p.error };
  const invited = Boolean((await cookies()).get('lg_join')?.value);
  const circleName = text(fd, 'circle', 40);
  const hasCircle = (await circlesOf(user.id)).length > 0;
  if (!invited && !hasCircle && !circleName) return { error: 'Give your group a name, like Family.' };
  await sql`update users set name = ${p.name!}, birth_month = ${p.month!}, birth_day = ${p.day!} where id = ${user.id}`;
  const joined = await redeemInvite(user.id);
  if (!joined && !hasCircle) {
    if (!circleName) return { error: 'That invite link was replaced. Ask for the new one.' };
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
  const { user } = await requireMember();
  const name = text(fd, 'circle', 40);
  if (!name) return { error: 'Give the group a name.' };
  await makeCircle(user.id, name, text(fd, 'timezone', 60), readArt(fd));
  redirect('/');
}

/** Name and picture, for everyone in the group. */
export async function saveGroup(_: State, fd: FormData): Promise<State> {
  const { circle } = await requireMember();
  const name = text(fd, 'circle', 40);
  if (!circle.is_owner) return { error: 'Only the person who runs the group can change this.' };
  if (!name) return { error: 'Give the group a name.' };
  await sql`update circles set name = ${name}, art = ${readArt(fd)} where id = ${circle.id}`;
  revalidatePath('/', 'layout');
  return { ok: Date.now() };
}

/** What this person calls the group. Nobody else sees it. */
export async function saveNickname(_: State, fd: FormData): Promise<State> {
  const { user, circle } = await requireMember();
  await sql`update members set nickname = ${text(fd, 'nickname', 40) || null} where circle_id = ${circle.id} and user_id = ${user.id}`;
  revalidatePath('/', 'layout');
  return { ok: Date.now() };
}

export async function switchCircle(id: string) {
  const { circles } = await requireMember();
  if (circles.some((c) => c.id === id)) {
    (await cookies()).set('lg_circle', id, { ...cookieOptions, maxAge: 400 * 86_400 });
  }
  redirect('/');
}

export async function saveProfile(_: State, fd: FormData): Promise<State> {
  const { user } = await requireMember();
  const p = readProfile(fd);
  if (p.error) return { error: p.error };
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

/* ---------- "I'm around" ---------- */

async function postSignal(day: string, kind: string, from: string | null, until: string | null) {
  const { user, circle } = await requireMember();
  const today = dayOf(new Date(), circle.timezone);
  if (!isDay(day) || day < today || day > addDays(today, 60) || !['invite', 'host', 'busy'].includes(kind)) return false;
  const [row] = await sql`
    insert into signals (circle_id, user_id, day, kind, from_time, until_time, expires_at)
    values (${circle.id}, ${user.id}, ${day}, ${kind}, ${from}, ${until},
      ${until ? sql`(${day}::date + ${until}::time)` : sql`(${day}::date + 1)::timestamp`} at time zone ${circle.timezone})
    on conflict (circle_id, user_id, day) do update
      set kind = excluded.kind, from_time = excluded.from_time, until_time = excluded.until_time, expires_at = excluded.expires_at
    returning (xmax = 0) as fresh`;
  // Only the first tap for a day sends an alert; changing your mind doesn't buzz everyone again.
  if (row.fresh && kind !== 'busy') {
    // When someone asked, the answers go to them and not to the whole circle.
    const [ask] = await sql`select user_id from asks where circle_id = ${circle.id} and day = ${day}`;
    const ids = ask && ask.user_id !== user.id ? [ask.user_id as string] : await others(circle.id, user.id);
    const when = day === today ? 'today' : `on ${weekday(day, 'long')}`;
    tell(ids, {
      title: kind === 'host' ? `${user.name} can host ${when}` : `${user.name} is free ${when}`,
      body: [from && `From ${clockLabel(from)}`, until && `Until ${clockLabel(until)}`].filter(Boolean).join('. ') || circle.real_name,
      url: goTo(circle.id, `/?d=${day}`),
    });
  }
  return true;
}

/** The big buttons under the calendar. Tapping the one that's on turns it off. */
export async function tapSignal(kind: 'invite' | 'host' | 'busy', day: string) {
  const { user, circle } = await requireMember();
  if (!isDay(day)) return;
  const off = await sql`delete from signals where circle_id = ${circle.id} and user_id = ${user.id} and day = ${day} and kind = ${kind}
    and expires_at > now() returning 1`;
  if (!off.length) await postSignal(day, kind, null, null);
  revalidatePath('/');
}

export async function saveSignal(_: State, fd: FormData): Promise<State> {
  const from = text(fd, 'from', 5);
  const until = text(fd, 'until', 5);
  if ((from && !isTime(from)) || (until && !isTime(until))) return { error: 'Check the times.' };
  if (from && until && until <= from) return { error: 'The end time has to be later than the start.' };
  const day = text(fd, 'day', 10);
  const { circle } = await requireMember();
  const now = new Date();
  if (until && day === dayOf(now, circle.timezone)) {
    const [p] = await sql`select ${until}::time <= (now() at time zone ${circle.timezone})::time as past`;
    if (p.past) return { error: 'That time has already passed today.' };
  }
  if (!(await postSignal(day, text(fd, 'kind', 6), from || null, until || null))) return { error: 'Pick a day from today on.' };
  redirect(`/?d=${day}`);
}

/** "Who's free?" to the whole circle, once for each day. */
export async function askAround(day: string) {
  const { user, circle } = await requireMember();
  const today = dayOf(new Date(), circle.timezone);
  if (!isDay(day) || day < today || day > addDays(today, 60) || !(await others(circle.id, user.id)).length) return;
  const asked = await sql`insert into asks (circle_id, user_id, day) values (${circle.id}, ${user.id}, ${day}) on conflict do nothing returning 1`;
  if (asked.length) {
    // No need to bother people who already said.
    const ids = await sql`select m.user_id from members m where m.circle_id = ${circle.id} and m.user_id <> ${user.id}
      and not exists (select 1 from signals s where s.circle_id = m.circle_id and s.user_id = m.user_id and s.day = ${day} and s.expires_at > now())`;
    tell(ids.map((r) => r.user_id as string), { title: `${user.name} asks: who’s free ${day === today ? 'today' : `on ${weekday(day, 'long')}`}?`, body: `${circle.real_name}. Tap to answer.`, url: goTo(circle.id, '/') });
  }
  revalidatePath('/');
}

/** "I'd come", to someone who said they can host. Tapping again takes it back. */
export async function tapTaker(hostId: string, day: string) {
  const { user, circle } = await requireMember();
  if (!isDay(day) || hostId === user.id) return;
  const off = await sql`delete from takers where circle_id = ${circle.id} and host_id = ${hostId} and day = ${day} and user_id = ${user.id} returning 1`;
  if (!off.length) {
    const on = await sql`insert into takers (circle_id, host_id, day, user_id)
      select circle_id, user_id, day, ${user.id} from signals
      where circle_id = ${circle.id} and user_id::text = ${hostId} and day = ${day} and kind = 'host' and expires_at > now()
      on conflict do nothing returning 1`;
    if (on.length) {
      const today = dayOf(new Date(), circle.timezone);
      tell([hostId], {
        title: `${user.name} would come ${day === today ? 'today' : `on ${weekday(day, 'long')}`}`,
        body: 'Tap to plan it.', url: goTo(circle.id, `/new?day=${day}&with=${user.id}`),
      });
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
  return ids.length ? { everyone: false, ids: [...new Set(ids)] } : { error: 'Pick at least one person, or invite everyone.' };
}


async function readGathering(fd: FormData, timezone: string) {
  const title = text(fd, 'title', 80);
  const day = text(fd, 'day', 10);
  const start = text(fd, 'start', 5);
  const end = text(fd, 'end', 5);
  if (!title) return { error: 'Give it a name, like Sunday dinner.' };
  if (!isDay(day) || !isTime(start) || !isTime(end)) return { error: 'Pick the day, and when it starts and ends.' };
  // An end time at or before the start means it runs past midnight.
  const endDay = end <= start ? addDays(day, 1) : day;
  const [t] = await sql<{ starts_at: Date; ends_at: Date }[]>`
    select (${day}::date + ${start}::time) at time zone ${timezone} as starts_at,
           (${endDay}::date + ${end}::time) at time zone ${timezone} as ends_at`;
  if (t.ends_at <= t.starts_at) return { error: 'Check the start and end times.' };
  return {
    value: {
      title, place: text(fd, 'place', 160), note: text(fd, 'note', 500),
      art: readArt(fd), starts_at: t.starts_at, ends_at: t.ends_at,
    },
  };
}

export async function createGathering(_: State, fd: FormData): Promise<State> {
  const { user, circle } = await requireMember();
  const r = await readGathering(fd, circle.timezone);
  if (!r.value) return { error: r.error };
  if (r.value.ends_at < new Date()) return { error: 'That time has already passed. Pick a later one.' };
  const who = await readAudience(fd, circle.id, user.id);
  if (!who.ids) return { error: who.error };
  const id = await sql.begin(async (tx) => {
    const [g] = await tx`insert into gatherings ${tx({ ...r.value, everyone: who.everyone, circle_id: circle.id, host_id: user.id, guest_token: newToken(12) })} returning id`;
    await tx`insert into rsvps (gathering_id, user_id, answer) values (${g.id}, ${user.id}, 'in')`;
    if (!who.everyone) await tx`insert into invited ${tx(who.ids.map((user_id) => ({ gathering_id: g.id as string, user_id })))}`;
    return g.id as string;
  });
  tell(who.ids, {
    title: `${user.name} invited you: ${r.value.title}`,
    body: `${longDate(r.value.starts_at, circle.timezone)} at ${timeOf(r.value.starts_at, circle.timezone)}`,
    url: `/g/${id}`,
  });
  redirect(`/g/${id}`);
}

const comingTo = async (gatheringId: string, except: string) =>
  (await sql`select user_id from rsvps where gathering_id = ${gatheringId} and user_id is not null and user_id <> ${except} and answer <> 'no'`)
    .map((r) => r.user_id as string);

export async function updateGathering(id: string, _: State, fd: FormData): Promise<State> {
  const { user, g, isHost } = await requireGathering(id);
  if (!isHost) return { error: 'Only the host can change this.' };
  const r = await readGathering(fd, g.timezone);
  if (!r.value) return { error: r.error };
  const v = r.value;
  const who = await readAudience(fd, g.circle_id, user.id);
  if (!who.ids) return { error: who.error };
  const moved = +v.starts_at !== +g.starts_at || v.place !== g.place;
  const added = await sql.begin(async (tx) => {
    const before = new Set((await tx`select m.user_id from gatherings g join members m on m.circle_id = g.circle_id
      where g.id = ${id} and can_see(g, m.user_id)`).map((m) => m.user_id as string));
    await tx`update gatherings set ${tx({ ...v, everyone: who.everyone })}, revision = revision + 1,
      reminded_at = case when starts_at = ${v.starts_at} then reminded_at end where id = ${id}`;
    await tx`delete from invited where gathering_id = ${id}`;
    if (!who.everyone) {
      await tx`insert into invited ${tx(who.ids.map((user_id) => ({ gathering_id: id, user_id })))}`;
      // Someone taken off the list no longer counts, and whatever they were bringing is needed again.
      await tx`delete from rsvps where gathering_id = ${id} and user_id is not null and user_id <> ${user.id} and user_id not in ${tx(who.ids)}`;
    }
    return who.ids.filter((m) => !before.has(m));
  });
  if (added.length && !g.cancelled_at && v.ends_at > new Date()) {
    tell(added, {
      title: `${user.name} invited you: ${v.title}`,
      body: `${longDate(v.starts_at, g.timezone)} at ${timeOf(v.starts_at, g.timezone)}`, url: `/g/${id}`,
    });
  }
  if (moved && !g.cancelled_at) {
    tell((await comingTo(id, user.id)).filter((m) => !added.includes(m)), {
      title: `${v.title} changed`,
      body: `Now ${longDate(v.starts_at, g.timezone)} at ${timeOf(v.starts_at, g.timezone)}${v.place ? `, ${v.place}` : ''}`,
      url: `/g/${id}`,
    });
  }
  redirect(`/g/${id}`);
}

export async function cancelGathering(id: string) {
  const { user, g, isHost } = await requireGathering(id);
  if (!isHost || g.over || g.cancelled_at) return;
  await sql`update gatherings set cancelled_at = now(), revision = revision + 1 where id = ${id}`;
  tell(await comingTo(id, user.id), { title: `${g.title} is off`, body: `${user.name} cancelled it.`, url: `/g/${id}` });
  redirect(`/g/${id}`);
}

const answerWords: Record<string, string> = { in: 'is coming', maybe: 'might come', no: 'can’t make it' };

export async function answer(id: string, value: string, size: number) {
  const { user, g, isHost } = await requireGathering(id);
  if (!isAnswer(value) || g.over || g.cancelled_at) return;
  const party = Math.min(20, Math.max(1, Math.trunc(size) || 1));
  const [old] = await sql`select answer from rsvps where gathering_id = ${id} and user_id = ${user.id}`;
  await sql`insert into rsvps (gathering_id, user_id, answer, party_size) values (${id}, ${user.id}, ${value}, ${party})
    on conflict (gathering_id, user_id) do update set answer = excluded.answer, party_size = excluded.party_size`;
  if (value === 'no') await dropItems(sql`select id from rsvps where gathering_id = ${id} and user_id = ${user.id}`);
  if (!isHost && old?.answer !== value) {
    tell([g.host_id], { title: `${user.name} ${answerWords[value]}`, body: g.title, url: `/g/${id}` });
  }
  revalidatePath(`/g/${id}`);
}

/** Someone who isn't coming can't bring the ice. */
const dropItems = (rsvp: ReturnType<typeof sql>) => sql`update items set rsvp_id = null where rsvp_id in (${rsvp})`;

export async function addItem(id: string, _: State, fd: FormData): Promise<State> {
  const { g } = await requireGathering(id);
  const label = text(fd, 'label', 60);
  if (!label) return { error: 'Type what’s needed, like ice.' };
  if (g.over || g.cancelled_at) return {};
  const [n] = await sql`select count(*)::int as n from items where gathering_id = ${id}`;
  if (n.n >= 60) return { error: 'That’s a long list. Remove something first.' };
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
  const { user, g } = await requireGathering(id);
  const body = text(fd, 'body', 1000);
  if (!body) return { error: 'Type a comment first.' };
  await sql`insert into comments (gathering_id, user_id, body) values (${id}, ${user.id}, ${body})`;
  const talking = await sql`
    select distinct c.user_id from comments c join gatherings g on g.id = c.gathering_id
    where g.id = ${id} and can_see(g, c.user_id)`;
  const ids = new Set([g.host_id, ...talking.map((r) => r.user_id as string)]);
  ids.delete(user.id);
  tell([...ids], { title: `${user.name} on ${g.title}`, body: body.slice(0, 140), url: `/g/${id}` });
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
  const g = await gatheringByLink(token);
  if (!g) return { error: 'This invitation no longer exists.' };
  if (g.cancelled_at || g.over) return { error: 'This gathering isn’t taking answers anymore.' };
  const name = text(fd, 'name', 40);
  const value = text(fd, 'answer', 5);
  if (!name) return { error: 'Add your name so the host knows who’s coming.' };
  if (!isAnswer(value)) return { error: 'Tap one of the answers.' };
  const size = Math.min(20, Math.max(1, Math.trunc(Number(fd.get('size'))) || 1));
  const old = await guestRsvp(g.id);
  if (old) {
    await sql`update rsvps set guest_name = ${name}, answer = ${value}, party_size = ${size} where id = ${old.id}`;
    if (value === 'no') await dropItems(sql`select id from rsvps where id = ${old.id}`);
  } else {
    const [n] = await sql`select count(*)::int as n from rsvps where gathering_id = ${g.id} and user_id is null`;
    if (n.n >= 200) return { error: 'The guest list is full. Text the host directly.' };
    await sql`insert into rsvps (gathering_id, guest_name, guest_key_hash, answer, party_size)
      values (${g.id}, ${name}, ${await newGuestKey(g.id)}, ${value}, ${size})`;
  }
  if (old?.answer !== value) {
    tell([g.host_id], {
      title: `${name} ${answerWords[value]}`,
      body: value === 'in' && size > 1 ? `${g.title}, party of ${size}` : g.title,
      url: `/g/${g.id}`,
    });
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
