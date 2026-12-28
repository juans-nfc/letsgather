import Link from 'next/link';
import { askAround, tapSignal, tapTaker } from './actions';
import { requireMember, type Circle } from '@/lib/auth';
import { sql } from '@/lib/db';
import { APP_URL } from '@/lib/env';
import { cap, type Key, type T } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { inRange, peopleIn, upcoming, type Listed } from '@/lib/queries';
import { addDays, clockLabel, clockOf, dayOf, fullDay, shortDate, timeOf, weekday } from '@/lib/time';
import { sceneOf } from '@/components/art';
import { Tap } from '@/components/form';
import { GroupPicture } from '@/components/group';
import { IDEAS, timeOfDay } from '@/components/pictures';
import { Refresh } from '@/components/refresh';
import { Rich } from '@/components/rich';
import { ArtSvg, HowItWorks, Picture } from '@/components/scenes';
import { Share } from '@/components/share';
import { Dot, Shell } from '@/components/shell';

type Row = { circle_id: string; user_id: string; name: string; photo: string | null; day: string; kind: 'invite' | 'host' | 'busy'; from_time: string | null; until_time: string | null };
/** One person's plan for a day. With all groups on one calendar, groups says which ones can see it. */
type Signal = Row & { groups: string[] };

const everyText: Record<'week' | 'two' | 'month', Key> = { week: 'Every week', two: 'Every two weeks', month: 'Every month' };
const answered: Record<string, Key> = { in: 'You’re going', maybe: 'You might go', no: 'You can’t make it' };

const saysKey = (s: Row, me: boolean): Key => (s.kind === 'host' ? (me ? '{you} can host' : '{name} can host') : me ? '{you} are free' : '{name} is free');
const hours = (s: Row, t: T) =>
  [s.from_time && t('after {time}', { time: clockLabel(s.from_time, t) }), s.until_time && t('until {time}', { time: clockLabel(s.until_time, t) })].filter(Boolean).map((x) => ` ${x}`).join('');

function EventCard({ g, over, group, t }: { g: Listed; over: boolean; group?: Circle; t: T }) {
  const s = sceneOf(g.art);
  return (
    <Link href={`/g/${g.id}`} className={`grid grid-cols-[minmax(0,1fr)_112px] items-center gap-2 overflow-hidden rounded-2xl text-white hover:brightness-110 ${g.cancelled_at ? 'opacity-60' : ''}`} style={{ background: s.sky }}>
      <span className="block py-4 pl-4">
        {group && <span className="mb-1.5 flex items-center gap-2 text-[15px] font-semibold"><GroupPicture art={group.art} className="size-7 border border-white" />{group.name}</span>}
        <span className="block text-[22px] leading-[1.1] font-extrabold">{g.title}</span>
        <span className="mt-1 block text-[16px]">{timeOf(g.starts_at, g.timezone, t)} · {t(over ? '{n} went' : '{n} going', { n: g.going })}{g.every && !over ? ` · ${t(everyText[g.every])}` : ''}</span>
        <span className="mt-1.5 block text-[16px] font-bold underline underline-offset-4">
          {t(g.cancelled_at ? 'Cancelled' : over ? 'See the photos' : g.mine ? answered[g.mine] : 'Are you going?')}
        </span>
      </span>
      <span className="flex h-full items-end" style={{ background: s.ground }}><ArtSvg art={g.art} className="w-full" /></span>
    </Link>
  );
}

const tile = 'flex h-full w-full flex-col items-stretch rounded-2xl p-3.5 text-left hover:brightness-105 disabled:opacity-70';
const on = 'outline-4 -outline-offset-4 outline-ink';
function TileBody({ pic, title, text }: { pic: React.ComponentProps<typeof Picture>['name']; title: string; text: string }) {
  return (
    <>
      <Picture name={pic} className="mb-2.5 w-full max-w-[190px] self-center" />
      <span className="text-[20px] leading-tight font-extrabold">{title}</span>
      <span className="mt-0.5 text-[16px] leading-snug">{text}</span>
    </>
  );
}

export default async function Week({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user, circle, circles, scope, all } = await requireMember();
  const t = await getT();
  const ids = scope.map((c) => c.id);
  const groupOf = (id: string) => circles.find((c) => c.id === id)!;
  const tz = circle.timezone;
  const today = dayOf(new Date(), tz);
  const wanted = (await searchParams).d ?? '';
  const day = /^20\d\d-\d\d-\d\d$/.test(wanted) && !Number.isNaN(Date.parse(wanted)) && addDays(wanted, 0) === wanted ? wanted : today;
  const sunday = addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());
  const saturday = addDays(sunday, 6);

  const [rows, gatherings, coming, birthdays, takers, asks, people] = await Promise.all([
    sql<Row[]>`select s.circle_id, s.user_id, u.name, u.photo, s.day::text, s.kind, s.from_time::text, s.until_time::text
      from signals s join users u on u.id = s.user_id
      where s.circle_id in ${sql(ids)} and s.expires_at > now() and (s.day = ${today} or s.day between ${sunday} and ${saturday})
      order by s.from_time nulls first, u.name`,
    inRange(ids, user.id, sunday, saturday),
    upcoming(ids, user.id),
    sql<{ id: string; name: string; md: string }[]>`select distinct u.id, u.name, lpad(birth_month::text, 2, '0') || '-' || lpad(birth_day::text, 2, '0') as md
      from members m join users u on u.id = m.user_id where m.circle_id in ${sql(ids)} and birth_month is not null`,
    sql<{ host_id: string; user_id: string; name: string }[]>`select distinct t.host_id, t.user_id, u.name
      from takers t join users u on u.id = t.user_id where t.circle_id in ${sql(ids)} and t.day = ${day} order by u.name`,
    sql<{ circle_id: string; user_id: string; name: string; day: string; answered: boolean }[]>`select a.circle_id, a.user_id, u.name, a.day::text,
        exists (select 1 from signals s where s.circle_id = a.circle_id and s.day = a.day and s.user_id = ${user.id} and s.expires_at > now()) as answered
      from asks a join users u on u.id = a.user_id where a.circle_id in ${sql(ids)} and a.day >= ${today} order by a.day`,
    peopleIn(ids, user.id),
  ]);

  // Someone in two of your groups who said the same thing in both shows up once.
  const merged = new Map<string, Signal>();
  for (const r of rows) {
    const key = [r.user_id, r.day, r.kind, r.from_time, r.until_time].join();
    const have = merged.get(key);
    if (have) have.groups.push(r.circle_id);
    else merged.set(key, { ...r, groups: [r.circle_id] });
  }
  const everything = [...merged.values()];
  const signals = everything.filter((s) => s.kind !== 'busy');
  const busy = everything.filter((s) => s.kind === 'busy' && s.day === day);
  const onDay = (d: string) => ({
    signals: signals.filter((s) => s.day === d),
    events: gatherings.filter((g) => dayOf(g.starts_at, g.timezone) === d),
    birthdays: birthdays.filter((b) => d.endsWith(b.md) || (b.md === '02-29' && d.endsWith('02-28') && !addDays(d, 1).endsWith('02-29'))),
  });
  const picked = onDay(day);

  // Of a repeating gathering, only the next date is listed.
  const listed = new Set<string>();
  const later = coming.filter((g) => {
    if (dayOf(g.starts_at, g.timezone) <= saturday) return false;
    if (!g.series_id) return true;
    if (listed.has(g.series_id)) return false;
    listed.add(g.series_id);
    return true;
  });

  const said = (kind: string) => ids.every((id) => rows.some((s) => s.circle_id === id && s.user_id === user.id && s.day === day && s.kind === kind));
  const asked = asks.filter((a) => a.day === day);
  const ask = asked.length === ids.length ? (asked.find((a) => a.user_id === user.id) ?? asked[0]) : undefined;
  const waiting = asks.find((a) => a.user_id !== user.id && !a.answered);
  const isPast = day < today;
  const alone = !people.length;

  const time = timeOfDay(Number(clockOf(new Date(), tz).slice(0, 2)));
  const word = t(time === 'night' || time === 'evening' ? 'tonight' : 'today');
  /** "today", "tomorrow" or "Friday", or the date once it's further off. */
  const when = (d: string) => {
    if (d === today) return t('today');
    if (d === addDays(today, 1)) return t('tomorrow');
    const name = d < addDays(today, 7) ? weekday(d, t, 'long') : fullDay(d, t);
    return t.lang === 'es' ? t('on {day}', { day: name }) : name;
  };
  const free = [...new Map(signals.filter((s) => s.day === today && s.user_id !== user.id).map((s) => [s.user_id, s.name])).values()];
  const names = free.length > 2 ? t('{a}, {b} and {n} more', { a: free[0], b: free[1], n: free.length - 2 }) : free.length === 2 ? t('{a} and {b}', { a: free[0], b: free[1] }) : free[0];
  const headline = alone ? t('Welcome, {name}', { name: user.name }) : free.length ? t(free.length > 1 ? '{names} are free {when}' : '{names} is free {when}', { names, when: word }) : t('What are you doing {when}, {name}?', { when: word, name: user.name });
  const arrow = 'grid size-11 place-items-center rounded-full border-2 border-ink hover:bg-sun';
  const nameOf = (p: { user_id: string; name: string }) => (p.user_id === user.id ? t('You') : p.name);
  const birthdayOf = (b: { id: string; name: string }) => (b.id === user.id ? t('It’s your birthday') : t('{name}’s birthday', { name: b.name }));

  return (
    <Shell title={headline} tab="/" time={time} tall wide>
      <Refresh />

      {waiting && (
        <section className="mt-5 rounded-2xl bg-sun p-4">
          {all && <p className="mb-2 flex items-center gap-2 font-semibold"><GroupPicture art={groupOf(waiting.circle_id).art} className="size-8" />{groupOf(waiting.circle_id).name}</p>}
          <h2 className="text-[24px] leading-tight font-extrabold">{t('{name} asks: who’s free {when}?', { name: waiting.name, when: when(waiting.day) })}</h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <form action={tapSignal.bind(null, 'invite', waiting.day, waiting.circle_id)}><Tap className="btn w-full">{t('I’m free')}</Tap></form>
            <form action={tapSignal.bind(null, 'host', waiting.day, waiting.circle_id)}><Tap className="btn w-full">{t('I’ll host')}</Tap></form>
          </div>
          <form action={tapSignal.bind(null, 'busy', waiting.day, waiting.circle_id)}><Tap className="mt-1 min-h-11 font-semibold underline underline-offset-4">{t('I can’t')}</Tap></form>
        </section>
      )}

      {alone && !all && (
        <section className="mt-5 rounded-2xl bg-sun p-4">
          <h2 className="text-[24px] leading-tight font-extrabold">{t('First, bring in your people')}</h2>
          <p className="mt-1 mb-3">{t('You’re the only one in {group} so far. Text this link to family or friends, and they’ll show up on your calendar.', { group: circle.name })}</p>
          <Share url={`${APP_URL}/join/${circle.invite_token}`} text={t('Join {group} on Let’s Gather, so we can see who’s free and get together.', { group: circle.real_name })}>{t('Text them the link')}</Share>
        </section>
      )}

      <section aria-label={t('Week')} className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[24px] leading-tight font-extrabold">{sunday <= today && today <= saturday ? t('This week') : t('Week of {day}', { day: fullDay(sunday, t) })}</h2>
          <div className="flex items-center gap-2">
            {day !== today && <Link href="/" scroll={false} className="btn-text mr-1">{t('Today')}</Link>}
            <Link href={`/?d=${addDays(sunday, -7)}`} scroll={false} aria-label={t('Previous week')} className={arrow}><svg viewBox="0 0 24 24" aria-hidden="true" className="size-6"><path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="3" fill="none" /></svg></Link>
            <Link href={`/?d=${addDays(sunday, 7)}`} scroll={false} aria-label={t('Next week')} className={arrow}><svg viewBox="0 0 24 24" aria-hidden="true" className="size-6"><path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="3" fill="none" /></svg></Link>
          </div>
        </div>
        <ol className="grid grid-cols-7 overflow-hidden rounded-2xl border-2 border-ink">
          {Array.from({ length: 7 }, (_, i) => addDays(sunday, i)).map((d) => {
            const c = onDay(d);
            const shown = c.events.filter((g) => !g.cancelled_at);
            const label = [fullDay(d, t), ...shown.map((g) => g.title), ...c.birthdays.map(birthdayOf),
              ...c.signals.map((s) => t(saysKey(s, s.user_id === user.id), { name: s.name, you: t('You') }) + hours(s, t))].join(', ');
            return (
              <li key={d} className="border-rule not-last:border-r">
                <Link href={d === today ? '/' : `/?d=${d}`} scroll={false} aria-label={label} aria-current={d === day ? 'date' : undefined}
                  className={`flex h-full min-h-[148px] flex-col items-center gap-1.5 px-1 pt-2 pb-2.5 sm:min-h-[210px] sm:items-stretch sm:px-2 ${d === day ? 'bg-sun' : d < today ? 'bg-[#f1f1f5] text-soft' : 'hover:bg-sun/30'}`}>
                  <span className="text-center text-[14px] font-semibold sm:text-left">{cap(weekday(d, t))}</span>
                  <span className={`grid size-9 flex-none place-items-center rounded-full text-[21px] leading-none font-extrabold sm:text-[24px] ${d === today ? 'bg-red text-white' : ''}`}>{Number(d.slice(8))}</span>
                  {shown.slice(0, 2).map((g) => (
                    <span key={g.id} className="relative block w-full overflow-hidden rounded-lg text-white" style={{ background: sceneOf(g.art).sky }}>
                      <ArtSvg art={g.art} className="mx-auto w-full max-w-[64px]" />
                      {all && <GroupPicture art={groupOf(g.circle_id).art} className="absolute top-0.5 left-0.5 size-4 rounded-md! ring-1 ring-white sm:size-6" />}
                      <span className="hidden px-1.5 pb-1.5 text-[14px] leading-tight font-bold sm:block">{g.title}</span>
                    </span>
                  ))}
                  {c.birthdays.length > 0 && !shown.length && (
                    <span className="block w-full overflow-hidden rounded-lg text-white" style={{ background: sceneOf('birthday').sky }}>
                      <ArtSvg art="birthday" className="mx-auto w-full max-w-[64px]" />
                      <span className="hidden px-1.5 pb-1.5 text-[14px] leading-tight font-bold sm:block">{birthdayOf(c.birthdays[0])}</span>
                    </span>
                  )}
                  {c.signals.length > 0 && (
                    <span className="flex flex-wrap justify-center gap-1 sm:justify-start">
                      {c.signals.slice(0, 3).map((s) => <Dot key={s.user_id + s.kind} id={s.user_id} name={s.name} photo={s.photo} small home={s.kind === 'host'} />)}
                      {c.signals.length > 3 && <span className="text-[14px] font-bold">+{c.signals.length - 3}</span>}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-[15px] text-soft">{t('Tap a day. Circles are people who are free, squares are people who can host.')}</p>
      </section>

      <section className="mt-6" aria-live="polite">
        <h2 className="mb-3 text-[24px] leading-tight font-extrabold">{day === today ? t('Today') : cap(weekday(day, t, 'long'))}, {fullDay(day, t)}</h2>
        <div className="flex flex-col gap-3">
          {picked.events.map((g) => <EventCard key={g.id} g={g} t={t} over={g.ends_at <= new Date()} group={all ? groupOf(g.circle_id) : undefined} />)}
          {picked.birthdays.map((b) => (
            <div key={b.id} className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-4 overflow-hidden rounded-2xl text-white" style={{ background: sceneOf('birthday').sky }}>
              <ArtSvg art="birthday" className="w-full" />
              <div className="py-2.5 pr-3">
                <strong className="text-[20px]">{birthdayOf(b)}</strong>
                {!isPast && <Link className="flex min-h-11 items-center font-semibold underline underline-offset-4" href={`/new?${new URLSearchParams({ day, art: 'birthday', title: t('{name}’s birthday', { name: b.name }) })}`}>{t('Host something')}</Link>}
              </div>
            </div>
          ))}
          {picked.signals.map((s) => {
            const me = s.user_id === user.id;
            const would = s.kind === 'host' ? takers.filter((x) => x.host_id === s.user_id) : [];
            const iWould = would.some((x) => x.user_id === user.id);
            const group = all ? `&group=${s.groups[0]}` : '';
            return (
              <div key={s.user_id + s.kind + s.groups[0]} className="flex min-h-11 items-center gap-3">
                <Dot id={s.user_id} name={s.name} photo={s.photo} home={s.kind === 'host'} />
                <div className="flex-1 text-[18px] leading-tight">
                  <p><Rich text={t(saysKey(s, me))} parts={{ name: <strong>{s.name}</strong>, you: <strong>{t('You')}</strong> }} />{hours(s, t)}</p>
                  {all && <p className="text-[15px] text-soft">{s.groups.map((id) => groupOf(id).name).join(', ')}</p>}
                  {would.length > 0 && <p className="text-[16px] text-soft">{t('Would come: {names}', { names: would.map(nameOf).join(', ') })}</p>}
                </div>
                {!me && s.kind === 'invite' && <Link href={`/new?day=${day}&with=${s.user_id}${group}`} className="btn-text flex-none" aria-label={t('Invite {name}', { name: s.name })}>{t('Invite')}</Link>}
                {!me && s.kind === 'host' && <form action={tapTaker.bind(null, s.groups[0], s.user_id, day)} className="flex-none"><Tap className="btn-text" aria-pressed={iWould}>{iWould ? t('Undo') : t('I’d come')}</Tap></form>}
                {me && s.kind === 'host' && <Link href={`/new?day=${day}${would.length ? `&with=${would.map((x) => x.user_id).join(',')}` : ''}${s.groups.length === 1 ? group : ''}`} className="btn-text flex-none">{t('Plan it')}</Link>}
              </div>
            );
          })}
          {busy.length > 0 && <p className="text-[16px] text-soft">{t('Can’t make it: {names}', { names: [...new Set(busy.map(nameOf))].join(', ') })}</p>}
          {!picked.events.length && !picked.birthdays.length && !picked.signals.length && <p>{isPast ? t('Nothing happened here.') : t('Nothing yet. Be the one who starts something.')}</p>}
        </div>

        {!isPast && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <form action={tapSignal.bind(null, 'invite', day, null)}>
                <Tap aria-pressed={said('invite')} className={`${tile} bg-sun text-ink ${said('invite') ? on : ''}`}>
                  {said('invite') ? <TileBody pic="free" title={t('You’re free')} text={t('Everyone can see it. Tap to undo.')} /> : <TileBody pic="free" title={t('I’m free')} text={all ? t('Tell all your groups at once.') : t('Let people know you’re up for something {when}.', { when: when(day) })} />}
                </Tap>
              </form>
              <form action={tapSignal.bind(null, 'host', day, null)}>
                <Tap aria-pressed={said('host')} className={`${tile} bg-[#d0225a] text-white ${said('host') ? on : ''}`}>
                  {said('host') ? <TileBody pic="host" title={t('You can host')} text={t('Everyone can see it. Tap to undo.')} /> : <TileBody pic="host" title={t('I’ll host')} text={all ? t('Tell all your groups they can come over.') : t('Tell people they can come to your place.')} />}
                </Tap>
              </form>
              {alone ? (
                <Link href="/people" className={`${tile} bg-[#0b7f86] text-white`}><TileBody pic="ask" title={t('Add people')} text={t('Then you can ask who’s free.')} /></Link>
              ) : ask ? (
                <div className={`${tile} bg-[#0b7f86] text-white`}><TileBody pic="ask" title={ask.user_id === user.id ? t('You asked') : t('{name} asked', { name: ask.name })} text={t('Answers show up on this day.')} /></div>
              ) : (
                <form action={askAround.bind(null, day)}><Tap className={`${tile} bg-[#0b7f86] text-white`}><TileBody pic="ask" title={t('Who’s free?')} text={all ? t('Ask all your groups. They answer with a tap.') : t('Ask everyone. They answer with a tap.')} /></Tap></form>
              )}
              <Link href={`/new?day=${day}`} className={`${tile} bg-[#5a2ca0] text-white`}><TileBody pic="plan" title={t('Plan something')} text={t('Send out real invitations.')} /></Link>
            </div>
            <Link href={`/signal?d=${day}`} className="btn-text mt-1">{t('Only free for part of the day?')}</Link>
          </>
        )}
      </section>

      {later.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[24px] font-extrabold">{t('Coming up later')}</h2>
          <ul>
            {later.map((g) => (
              <li key={g.id}>
                <Link href={`/g/${g.id}`} className="flex min-h-16 items-center gap-3.5 border-b border-rule py-2 hover:text-blue">
                  <span className="w-14 flex-none overflow-hidden rounded-lg" style={{ background: sceneOf(g.art).sky }}><ArtSvg art={g.art} className="w-full" /></span>
                  <span className="flex-1 leading-tight">
                    <strong className={g.cancelled_at ? 'line-through' : ''}>{g.title}</strong>
                    {(all || g.every) && <span className="block text-[15px] text-soft">{[all && groupOf(g.circle_id).name, g.every && t(everyText[g.every])].filter(Boolean).join(' · ')}</span>}
                  </span>
                  <span className="flex-none">{cap(shortDate(g.starts_at, g.timezone, t))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-7 pb-6">
        <h2 className="text-[24px] font-extrabold">{t('Need an idea?')}</h2>
        <p className="mb-3">{t('Tap one and most of the invitation is done.')}</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {IDEAS.map((idea) => (
            <li key={idea.title}>
              <Link href={`/new?${new URLSearchParams({ title: t(idea.title), art: idea.art, start: idea.start, end: idea.end, ...(isPast ? {} : { day }) })}`}
                className="flex h-full flex-col justify-between overflow-hidden rounded-2xl text-white hover:brightness-110" style={{ background: sceneOf(idea.art).sky }}>
                <strong className="px-3.5 pt-3 text-[19px] leading-tight font-extrabold">{t(idea.title)}</strong>
                <ArtSvg art={idea.art} className="mx-auto w-[85%] max-w-[230px]" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {alone && <section className="pb-6"><h2 className="mb-3 text-[24px] font-extrabold">{t('How it works')}</h2><HowItWorks /></section>}
    </Shell>
  );
}
