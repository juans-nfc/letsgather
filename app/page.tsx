import Link from 'next/link';
import { askAround, switchCircle, tapSignal, tapTaker } from './actions';
import { requireMember } from '@/lib/auth';
import { sql } from '@/lib/db';
import { APP_URL } from '@/lib/env';
import { inRange, peopleIn, upcoming, type Listed } from '@/lib/queries';
import { addDays, clockLabel, clockOf, dayOf, fullDay, shortDate, timeOf, weekday } from '@/lib/time';
import { sceneOf } from '@/components/art';
import { Tap } from '@/components/form';
import { IDEAS, timeOfDay } from '@/components/pictures';
import { Refresh } from '@/components/refresh';
import { ArtSvg, HowItWorks, Picture } from '@/components/scenes';
import { Share } from '@/components/share';
import { Dot, Shell } from '@/components/shell';

type Signal = { user_id: string; name: string; day: string; kind: 'invite' | 'host' | 'busy'; from_time: string | null; until_time: string | null };

function says(s: Signal, me: boolean) {
  const verb = s.kind === 'host' ? 'can host' : me ? 'are free' : 'is free';
  return [verb, s.from_time && `after ${clockLabel(s.from_time)}`, s.until_time && `until ${clockLabel(s.until_time)}`].filter(Boolean).join(' ');
}

const answered: Record<string, string> = { in: 'You’re going', maybe: 'You might go', no: 'You can’t make it' };

function EventCard({ g, tz, over }: { g: Listed; tz: string; over: boolean }) {
  const s = sceneOf(g.art);
  return (
    <Link href={`/g/${g.id}`} className={`grid grid-cols-[minmax(0,1fr)_112px] items-center gap-2 overflow-hidden rounded-2xl text-white hover:brightness-110 ${g.cancelled_at ? 'opacity-60' : ''}`} style={{ background: s.sky }}>
      <span className="block py-4 pl-4">
        <span className="block text-[22px] leading-[1.1] font-extrabold">{g.title}</span>
        <span className="mt-1 block text-[16px]">{timeOf(g.starts_at, tz)}, {g.going} {over ? 'went' : 'going'}</span>
        <span className="mt-1.5 block text-[16px] font-bold underline underline-offset-4">
          {g.cancelled_at ? 'Cancelled' : over ? 'See the photos' : g.mine ? answered[g.mine] : 'Are you going?'}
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
  const { user, circle, circles } = await requireMember();
  const tz = circle.timezone;
  const today = dayOf(new Date(), tz);
  const asked = (await searchParams).d ?? '';
  const day = /^20\d\d-\d\d-\d\d$/.test(asked) && !Number.isNaN(Date.parse(asked)) && addDays(asked, 0) === asked ? asked : today;
  const sunday = addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());
  const saturday = addDays(sunday, 6);

  const [allSignals, gatherings, coming, birthdays, takers, asks, people] = await Promise.all([
    sql<Signal[]>`select s.user_id, u.name, s.day::text, s.kind, s.from_time::text, s.until_time::text
      from signals s join users u on u.id = s.user_id
      where s.circle_id = ${circle.id} and s.expires_at > now() and (s.day = ${today} or s.day between ${sunday} and ${saturday})
      order by s.from_time nulls first, u.name`,
    inRange(circle.id, user.id, sunday, saturday, tz),
    upcoming(circle.id, user.id),
    sql<{ id: string; name: string; md: string }[]>`select u.id, u.name, lpad(birth_month::text, 2, '0') || '-' || lpad(birth_day::text, 2, '0') as md
      from members m join users u on u.id = m.user_id where m.circle_id = ${circle.id} and birth_month is not null`,
    sql<{ host_id: string; user_id: string; name: string }[]>`select t.host_id, t.user_id, u.name
      from takers t join users u on u.id = t.user_id where t.circle_id = ${circle.id} and t.day = ${day} order by u.name`,
    sql<{ user_id: string; name: string; day: string; answered: boolean }[]>`select a.user_id, u.name, a.day::text,
        exists (select 1 from signals s where s.circle_id = a.circle_id and s.day = a.day and s.user_id = ${user.id} and s.expires_at > now()) as answered
      from asks a join users u on u.id = a.user_id where a.circle_id = ${circle.id} and a.day >= ${today} order by a.day`,
    peopleIn(circle.id, user.id),
  ]);

  const signals = allSignals.filter((s) => s.kind !== 'busy');
  const on_ = (d: string) => ({
    signals: signals.filter((s) => s.day === d),
    events: gatherings.filter((g) => dayOf(g.starts_at, tz) === d),
    birthdays: birthdays.filter((b) => d.endsWith(b.md) || (b.md === '02-29' && d.endsWith('02-28') && !addDays(d, 1).endsWith('02-29'))),
  });
  const picked = on_(day);
  const busy = allSignals.filter((s) => s.kind === 'busy' && s.day === day);
  const later = coming.filter((g) => dayOf(g.starts_at, tz) > saturday);
  const mine = allSignals.find((s) => s.user_id === user.id && s.day === day)?.kind;
  const ask = asks.find((a) => a.day === day);
  const waiting = asks.find((a) => a.user_id !== user.id && !a.answered);
  const isPast = day < today;
  const alone = !people.length;

  const time = timeOfDay(Number(clockOf(new Date(), tz).slice(0, 2)));
  const word = time === 'night' || time === 'evening' ? 'tonight' : 'today';
  /** "today", "tomorrow" or "Friday", or the date once it's further off. */
  const when = (d: string) => (d === today ? 'today' : d === addDays(today, 1) ? 'tomorrow' : d < addDays(today, 7) ? weekday(d, 'long') : fullDay(d));
  const free = signals.filter((s) => s.day === today && s.user_id !== user.id);
  const names = free.length > 2 ? `${free[0].name}, ${free[1].name} and ${free.length - 2} more` : free.map((s) => s.name).join(' and ');
  const headline = alone ? `Welcome, ${user.name}` : free.length ? `${names} ${free.length > 1 ? 'are' : 'is'} free ${word}` : `What are you doing ${word}, ${user.name}?`;
  const arrow = 'grid size-11 place-items-center rounded-full border-2 border-ink hover:bg-sun';

  return (
    <Shell
      title={headline} over={`Let’s Gather, ${circle.name}`} tab="/" time={time} tall wide
      action={circles.length > 1 && (
        <details className="relative">
          <summary className="flex min-h-11 list-none items-center font-semibold underline underline-offset-4">Switch circle</summary>
          <ul className="absolute left-0 z-10 min-w-48 border-2 border-ink bg-white text-ink">
            {circles.map((c) => (
              <li key={c.id}>
                <form action={switchCircle.bind(null, c.id)}>
                  <Tap className={`min-h-12 w-full px-4 text-left hover:bg-sun ${c.id === circle.id ? 'font-extrabold' : ''}`}>{c.name}</Tap>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    >
      <Refresh />

      {waiting && (
        <section className="mt-5 rounded-2xl bg-sun p-4">
          <h2 className="text-[24px] leading-tight font-extrabold">{waiting.name} asks: who’s free {when(waiting.day)}?</h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <form action={tapSignal.bind(null, 'invite', waiting.day)}><Tap className="btn w-full">I’m free</Tap></form>
            <form action={tapSignal.bind(null, 'host', waiting.day)}><Tap className="btn w-full">I’ll host</Tap></form>
          </div>
          <form action={tapSignal.bind(null, 'busy', waiting.day)}><Tap className="mt-1 min-h-11 font-semibold underline underline-offset-4">I can’t</Tap></form>
        </section>
      )}

      {alone && (
        <section className="mt-5 rounded-2xl bg-sun p-4">
          <h2 className="text-[24px] leading-tight font-extrabold">First, bring in your people</h2>
          <p className="mt-1 mb-3">You’re the only one in {circle.name} so far. Text this link to family or friends, and they’ll show up on your calendar.</p>
          <Share url={`${APP_URL}/join/${circle.invite_token}`} text={`Join ${circle.name} on Let’s Gather, so we can see who’s free and get together.`}>Text them the link</Share>
        </section>
      )}

      <section aria-label="Week" className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[24px] leading-tight font-extrabold">{sunday <= today && today <= saturday ? 'This week' : `Week of ${fullDay(sunday)}`}</h2>
          <div className="flex items-center gap-2">
            {(day !== today) && <Link href="/" scroll={false} className="btn-text mr-1">Today</Link>}
            <Link href={`/?d=${addDays(sunday, -7)}`} scroll={false} aria-label="Previous week" className={arrow}><svg viewBox="0 0 24 24" aria-hidden="true" className="size-6"><path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="3" fill="none" /></svg></Link>
            <Link href={`/?d=${addDays(sunday, 7)}`} scroll={false} aria-label="Next week" className={arrow}><svg viewBox="0 0 24 24" aria-hidden="true" className="size-6"><path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="3" fill="none" /></svg></Link>
          </div>
        </div>
        <ol className="grid grid-cols-7 overflow-hidden rounded-2xl border-2 border-ink">
          {Array.from({ length: 7 }, (_, i) => addDays(sunday, i)).map((d) => {
            const c = on_(d);
            const shown = c.events.filter((g) => !g.cancelled_at);
            const label = [fullDay(d), ...shown.map((g) => g.title), ...c.birthdays.map((b) => `${b.name}’s birthday`), ...c.signals.map((s) => `${s.user_id === user.id ? 'You' : s.name} ${says(s, s.user_id === user.id)}`)].join(', ');
            return (
              <li key={d} className="border-rule not-last:border-r">
                <Link href={d === today ? '/' : `/?d=${d}`} scroll={false} aria-label={label} aria-current={d === day ? 'date' : undefined}
                  className={`flex h-full min-h-[148px] flex-col items-center gap-1.5 px-1 pt-2 pb-2.5 sm:min-h-[210px] sm:items-stretch sm:px-2 ${d === day ? 'bg-sun' : d < today ? 'bg-[#f1f1f5] text-soft' : 'hover:bg-sun/30'}`}>
                  <span className="text-center text-[14px] font-semibold sm:text-left">{weekday(d)}</span>
                  <span className={`grid size-9 flex-none place-items-center rounded-full text-[21px] leading-none font-extrabold sm:text-[24px] ${d === today ? 'bg-red text-white' : ''}`}>{Number(d.slice(8))}</span>
                  {shown.slice(0, 2).map((g) => (
                    <span key={g.id} className="block w-full overflow-hidden rounded-lg text-white" style={{ background: sceneOf(g.art).sky }}>
                      <ArtSvg art={g.art} className="mx-auto w-full max-w-[64px]" />
                      <span className="hidden px-1.5 pb-1.5 text-[14px] leading-tight font-bold sm:block">{g.title}</span>
                    </span>
                  ))}
                  {c.birthdays.length > 0 && !shown.length && (
                    <span className="block w-full overflow-hidden rounded-lg text-white" style={{ background: sceneOf('birthday').sky }}>
                      <ArtSvg art="birthday" className="mx-auto w-full max-w-[64px]" />
                      <span className="hidden px-1.5 pb-1.5 text-[14px] leading-tight font-bold sm:block">{c.birthdays[0].name}’s birthday</span>
                    </span>
                  )}
                  {c.signals.length > 0 && (
                    <span className="flex flex-wrap justify-center gap-1 sm:justify-start">
                      {c.signals.slice(0, 3).map((s) => <Dot key={s.user_id} id={s.user_id} name={s.name} small home={s.kind === 'host'} />)}
                      {c.signals.length > 3 && <span className="text-[14px] font-bold">+{c.signals.length - 3}</span>}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-[15px] text-soft">Tap a day. Circles are people who are free, squares are people who can host.</p>
      </section>

      <section className="mt-6" aria-live="polite">
        <h2 className="mb-3 text-[24px] leading-tight font-extrabold">{day === today ? `Today, ${fullDay(day)}` : `${weekday(day, 'long')}, ${fullDay(day)}`}</h2>
        <div className="flex flex-col gap-3">
          {picked.events.map((g) => <EventCard key={g.id} g={g} tz={tz} over={g.ends_at <= new Date()} />)}
          {picked.birthdays.map((b) => (
            <div key={b.id} className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-4 overflow-hidden rounded-2xl text-white" style={{ background: sceneOf('birthday').sky }}>
              <ArtSvg art="birthday" className="w-full" />
              <div className="py-2.5 pr-3">
                <strong className="text-[20px]">{b.id === user.id ? 'It’s your birthday' : `${b.name}’s birthday`}</strong>
                {!isPast && <Link className="flex min-h-11 items-center font-semibold underline underline-offset-4" href={`/new?day=${day}&art=birthday&title=${encodeURIComponent(`${b.name}’s birthday`)}`}>Host something</Link>}
              </div>
            </div>
          ))}
          {picked.signals.map((s) => {
            const me = s.user_id === user.id;
            const would = s.kind === 'host' ? takers.filter((t) => t.host_id === s.user_id) : [];
            const iWould = would.some((t) => t.user_id === user.id);
            return (
              <div key={s.user_id} className="flex min-h-11 items-center gap-3">
                <Dot id={s.user_id} name={s.name} home={s.kind === 'host'} />
                <p className="flex-1 text-[18px] leading-tight">
                  <strong>{me ? 'You' : s.name}</strong> {says(s, me)}
                  {would.length > 0 && <span className="block text-[16px] text-soft">{would.map((t) => (t.user_id === user.id ? 'You' : t.name)).join(', ')} would come</span>}
                </p>
                {!me && s.kind === 'invite' && <Link href={`/new?day=${day}&with=${s.user_id}`} className="btn-text flex-none" aria-label={`Invite ${s.name}`}>Invite</Link>}
                {!me && s.kind === 'host' && <form action={tapTaker.bind(null, s.user_id, day)} className="flex-none"><Tap className="btn-text" aria-pressed={iWould}>{iWould ? 'Undo' : 'I’d come'}</Tap></form>}
                {me && s.kind === 'host' && <Link href={`/new?day=${day}${would.length ? `&with=${would.map((t) => t.user_id).join(',')}` : ''}`} className="btn-text flex-none">Plan it</Link>}
              </div>
            );
          })}
          {busy.length > 0 && <p className="text-[16px] text-soft">Can’t make it: {busy.map((s) => (s.user_id === user.id ? 'You' : s.name)).join(', ')}</p>}
          {!picked.events.length && !picked.birthdays.length && !picked.signals.length && <p>{isPast ? 'Nothing happened here.' : 'Nothing yet. Be the one who starts something.'}</p>}
        </div>

        {!isPast && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <form action={tapSignal.bind(null, 'invite', day)}>
                <Tap aria-pressed={mine === 'invite'} className={`${tile} bg-sun text-ink ${mine === 'invite' ? on : ''}`}>
                  {mine === 'invite' ? <TileBody pic="free" title="You’re free" text="Everyone can see it. Tap to undo." /> : <TileBody pic="free" title="I’m free" text={`Let people know you’re up for something ${when(day)}.`} />}
                </Tap>
              </form>
              <form action={tapSignal.bind(null, 'host', day)}>
                <Tap aria-pressed={mine === 'host'} className={`${tile} bg-[#d0225a] text-white ${mine === 'host' ? on : ''}`}>
                  {mine === 'host' ? <TileBody pic="host" title="You can host" text="Everyone can see it. Tap to undo." /> : <TileBody pic="host" title="I’ll host" text="Tell people they can come to your place." />}
                </Tap>
              </form>
              {alone ? (
                <Link href="/people" className={`${tile} bg-[#0b7f86] text-white`}><TileBody pic="ask" title="Add people" text="Then you can ask who’s free." /></Link>
              ) : ask ? (
                <div className={`${tile} bg-[#0b7f86] text-white`}><TileBody pic="ask" title={ask.user_id === user.id ? 'You asked' : `${ask.name} asked`} text="Answers show up on this day." /></div>
              ) : (
                <form action={askAround.bind(null, day)}><Tap className={`${tile} bg-[#0b7f86] text-white`}><TileBody pic="ask" title="Who’s free?" text="Ask everyone. They answer with a tap." /></Tap></form>
              )}
              <Link href={`/new?day=${day}`} className={`${tile} bg-[#5a2ca0] text-white`}><TileBody pic="plan" title="Plan something" text="Send out real invitations." /></Link>
            </div>
            <Link href={`/signal?d=${day}`} className="btn-text mt-1">Only free for part of the day?</Link>
          </>
        )}
      </section>

      {later.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[24px] font-extrabold">Coming up later</h2>
          <ul>
            {later.map((g) => (
              <li key={g.id}>
                <Link href={`/g/${g.id}`} className="flex min-h-16 items-center gap-3.5 border-b border-rule py-2 hover:text-blue">
                  <span className="w-14 flex-none overflow-hidden rounded-lg" style={{ background: sceneOf(g.art).sky }}><ArtSvg art={g.art} className="w-full" /></span>
                  <strong className={`flex-1 ${g.cancelled_at ? 'line-through' : ''}`}>{g.title}</strong><span className="flex-none">{shortDate(g.starts_at, tz)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-7 pb-6">
        <h2 className="text-[24px] font-extrabold">Need an idea?</h2>
        <p className="mb-3">Tap one and most of the invitation is done.</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {IDEAS.map((idea) => (
            <li key={idea.title}>
              <Link href={`/new?${new URLSearchParams({ title: idea.title, art: idea.art, start: idea.start, end: idea.end, ...(isPast ? {} : { day }) })}`}
                className="flex h-full flex-col justify-between overflow-hidden rounded-2xl text-white hover:brightness-110" style={{ background: sceneOf(idea.art).sky }}>
                <strong className="px-3.5 pt-3 text-[19px] leading-tight font-extrabold">{idea.title}</strong>
                <ArtSvg art={idea.art} className="mx-auto w-[85%] max-w-[230px]" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {alone && <section className="pb-6"><h2 className="mb-3 text-[24px] font-extrabold">How it works</h2><HowItWorks /></section>}
    </Shell>
  );
}
