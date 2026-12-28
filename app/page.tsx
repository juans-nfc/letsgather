import Link from 'next/link';
import { askAround, clearSignal, switchCircle, tapSignal, tapTaker } from './actions';
import { requireMember } from '@/lib/auth';
import { sql } from '@/lib/db';
import { peopleIn, upcoming, type Listed } from '@/lib/queries';
import { addDays, clockLabel, dayOf, shortDate, timeOf, weekday } from '@/lib/time';
import { Tap } from '@/components/form';
import { Dot, Shell } from '@/components/shell';

type Signal = { user_id: string; name: string; day: string; kind: 'invite' | 'host' | 'busy'; from_time: string | null; until_time: string | null };

function says(s: Signal, me: boolean) {
  const verb = s.kind === 'host' ? 'can host' : me ? 'want an invite' : 'wants an invite';
  const from = s.from_time && `after ${clockLabel(s.from_time)}`;
  const until = s.until_time && `until ${clockLabel(s.until_time)}`;
  return [verb, from, until].filter(Boolean).join(' ');
}

const answered: Record<string, string> = { in: 'You’re going', maybe: 'You might go', no: 'You can’t make it' };

function Event({ g, tz }: { g: Listed; tz: string }) {
  if (g.cancelled_at) {
    return <Link href={`/g/${g.id}`} className="block text-soft"><s>{g.title}</s><br />Cancelled</Link>;
  }
  return (
    <Link href={`/g/${g.id}`} className="block bg-sun p-3.5 hover:bg-[#ffc71a]">
      <span className="block text-[20px] leading-[1.15] font-extrabold">{g.title}</span>
      <span className="mt-1 block text-[16px]">{timeOf(g.starts_at, tz)}, {g.going} going</span>
      <span className={`mt-1.5 block text-[16px] ${g.mine ? '' : 'font-bold underline underline-offset-4'}`}>{g.mine ? answered[g.mine] : 'Are you going?'}</span>
    </Link>
  );
}

export default async function Week() {
  const { user, circle, circles } = await requireMember();
  const tz = circle.timezone;
  const today = dayOf(new Date(), tz);
  const lastDay = addDays(today, 6);

  const [allSignals, gatherings, birthdays, takers, [ask], people] = await Promise.all([
    sql<Signal[]>`select s.user_id, u.name, s.day::text, s.kind, s.from_time::text, s.until_time::text
      from signals s join users u on u.id = s.user_id
      where s.circle_id = ${circle.id} and s.expires_at > now() and s.day <= ${lastDay} order by s.from_time nulls first, u.name`,
    upcoming(circle.id, user.id),
    sql<{ id: string; name: string; md: string }[]>`select u.id, u.name, lpad(birth_month::text, 2, '0') || '-' || lpad(birth_day::text, 2, '0') as md
      from members m join users u on u.id = m.user_id where m.circle_id = ${circle.id} and birth_month is not null`,
    sql<{ host_id: string; day: string; user_id: string; name: string }[]>`select t.host_id, t.day::text, t.user_id, u.name
      from takers t join users u on u.id = t.user_id where t.circle_id = ${circle.id} and t.day between ${today} and ${lastDay} order by u.name`,
    sql<{ user_id: string; name: string }[]>`select a.user_id, u.name from asks a join users u on u.id = a.user_id
      where a.circle_id = ${circle.id} and a.day = ${today}`,
    peopleIn(circle.id, user.id),
  ]);
  const signals = allSignals.filter((s) => s.kind !== 'busy');
  const busy = allSignals.filter((s) => s.kind === 'busy' && s.day === today);

  // Something that started yesterday and is still going belongs to today.
  const dayFor = (g: Listed) => { const d = dayOf(g.starts_at, tz); return d < today ? today : d; };
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
    .map((day) => ({
      day,
      signals: signals.filter((s) => s.day === day),
      events: gatherings.filter((g) => dayFor(g) === day),
      birthdays: birthdays.filter((b) => day.endsWith(b.md) || (b.md === '02-29' && day.endsWith('02-28') && !addDays(day, 1).endsWith('02-29'))),
    }))
    .filter((d) => d.day === today || d.signals.length || d.events.length || d.birthdays.length);
  const later = gatherings.filter((g) => dayFor(g) > lastDay);
  const mine = allSignals.find((s) => s.user_id === user.id && s.day === today)?.kind;
  const needsAnswer = ask && ask.user_id !== user.id && !mine;
  const quiet = days.length === 1 && !days[0].signals.length && !days[0].events.length && !days[0].birthdays.length;

  return (
    <Shell
      title="This week" over={`Let’s Gather, ${circle.name}`} tab="/"
      action={circles.length > 1 && (
        <details className="relative">
          <summary className="flex min-h-11 list-none items-center font-semibold underline underline-offset-4">Switch</summary>
          <ul className="absolute right-0 z-10 min-w-48 border-2 border-ink bg-white text-ink sm:left-0">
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
      {needsAnswer && (
        <section className="mt-5 bg-sun p-4">
          <h2 className="text-[22px] leading-tight font-extrabold">{ask.name} asks: who’s around today?</h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <form action={tapSignal.bind(null, 'invite')}><Tap className="btn w-full">Invite me</Tap></form>
            <form action={tapSignal.bind(null, 'host')}><Tap className="btn w-full">I’ll host</Tap></form>
          </div>
          <form action={tapSignal.bind(null, 'busy')}><Tap className="mt-1 min-h-11 font-semibold underline underline-offset-4">Not today</Tap></form>
        </section>
      )}

      {days.map(({ day, signals: around, events, birthdays: born }) => {
        const isToday = day === today;
        return (
          <section key={day} aria-label={weekday(day, 'long')}
            className={`grid grid-cols-[68px_minmax(0,1fr)] gap-3.5 ${isToday ? 'border-b-2 border-ink py-5' : 'border-b border-rule py-4'}`}>
            <h2 className={isToday ? 'text-red' : ''}>
              <span className={`block leading-[0.9] font-extrabold ${isToday ? 'text-[52px]' : 'text-[34px]'}`}>{Number(day.slice(8))}</span>
              <span className={`mt-1.5 block text-[15px] font-semibold ${isToday ? '' : 'text-soft'}`}>{isToday ? 'Today' : weekday(day)}</span>
            </h2>
            <div className="flex flex-col justify-center gap-3">
              {events.map((g) => <Event key={g.id} g={g} tz={tz} />)}
              {born.map((b) => (
                <div key={b.id}>
                  <strong>{b.id === user.id ? 'It’s your birthday' : `${b.name}’s birthday`}</strong>
                  {!events.length && (
                    <><br /><Link className="btn-text" href={`/new?day=${day}&art=birthday&title=${encodeURIComponent(`${b.name}’s birthday`)}`}>Host something</Link></>
                  )}
                </div>
              ))}
              {around.map((s) => {
                const me = s.user_id === user.id;
                const coming = s.kind === 'host' ? takers.filter((t) => t.host_id === s.user_id && t.day === day) : [];
                const iWould = coming.some((t) => t.user_id === user.id);
                return (
                  <div key={s.user_id} className="flex items-center gap-2.5">
                    <Dot id={s.user_id} name={s.name} />
                    <p className="flex-1">
                      <strong>{me ? 'You' : s.name}</strong> {says(s, me)}
                      {coming.length > 0 && <span className="block text-[16px] text-soft">{coming.map((t) => (t.user_id === user.id ? 'You' : t.name)).join(', ')} would come</span>}
                    </p>
                    {!me && s.kind === 'invite' && <Link href={`/new?day=${day}&with=${s.user_id}`} className="btn-text flex-none" aria-label={`Invite ${s.name}`}>Invite</Link>}
                    {!me && s.kind === 'host' && <form action={tapTaker.bind(null, s.user_id, day)} className="flex-none"><Tap className="btn-text" aria-pressed={iWould}>{iWould ? 'Undo' : 'I’d come'}</Tap></form>}
                    {me && s.kind === 'host' && <Link href={`/new?day=${day}${coming.length ? `&with=${coming.map((t) => t.user_id).join(',')}` : ''}`} className="btn-text flex-none">Plan it</Link>}
                    {me && !isToday && <form action={clearSignal.bind(null, day)}><Tap className="btn-text" aria-label={`Clear ${weekday(day, 'long')}`}>Clear</Tap></form>}
                  </div>
                );
              })}
              {isToday && busy.length > 0 && <p className="text-[16px] text-soft">Not today: {busy.map((s) => (s.user_id === user.id ? 'You' : s.name)).join(', ')}</p>}
              {isToday && !around.length && !events.length && !born.length && <p>{quiet ? 'It’s quiet. Be the first to say you’re around.' : 'Nobody has said they’re around yet.'}</p>}
            </div>
          </section>
        );
      })}

      {later.length > 0 && (
        <section className="py-5">
          <h2 className="text-[20px] font-extrabold">Later</h2>
          <ul>
            {later.map((g) => (
              <li key={g.id}>
                <Link href={`/g/${g.id}`} className="flex min-h-12 items-center justify-between gap-4 border-b border-rule py-2 hover:text-blue">
                  <strong className={g.cancelled_at ? 'line-through' : ''}>{g.title}</strong><span className="flex-none">{shortDate(g.starts_at, tz)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="py-5">
        {!needsAnswer && (
          <>
        <h2 className="font-semibold">Are you around today?</h2>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {([['invite', 'Invite me'], ['host', 'I’ll host']] as const).map(([kind, label]) => (
            <form key={kind} action={tapSignal.bind(null, kind)}>
              <Tap aria-pressed={mine === kind} className={`${mine === kind ? 'btn-on' : 'btn-line'} w-full`}>{label}</Tap>
            </form>
          ))}
        </div>
          </>
        )}
        <Link href="/signal" className="btn-text mt-1">Another day, or set times</Link>
        {needsAnswer ? null : !people.length ? (
          <div className="mt-4 bg-sun p-4">
            <h2 className="text-[20px] leading-tight font-extrabold">You’re the only one here so far</h2>
            <p className="mt-1">Invite your people, and you’ll see when they’re around.</p>
            <Link href="/people" className="btn mt-3 w-full">Invite people</Link>
          </div>
        ) : ask ? (
          <p className="mt-3">{ask.user_id === user.id ? 'You asked everyone who’s around today. Answers show up above.' : `${ask.name} asked who’s around today.`}</p>
        ) : (
          <form action={askAround}><Tap className="btn-line mt-3 w-full">Ask who’s around today</Tap></form>
        )}
        <Link href="/new" className="btn mt-2.5 w-full">Plan a gathering</Link>
      </section>
    </Shell>
  );
}
