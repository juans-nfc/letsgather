import Link from 'next/link';
import { addComment, addItem, answer, claimItem, removeComment, removeItem } from '../../actions';
import { requireGathering, requireMember } from '@/lib/auth';
import { sql } from '@/lib/db';
import type { Key } from '@/lib/i18n';
import { cap } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { APP_URL } from '@/lib/env';
import { invitedTo, itemsOf, photosOf, rsvpsOf, type Rsvp } from '@/lib/queries';
import { longDate, shortDate, timeOf } from '@/lib/time';
import { sceneOf } from '@/components/art';
import { Form, Tap } from '@/components/form';
import { Refresh } from '@/components/refresh';
import { PartyHero } from '@/components/scenes';
import { GroupPicture } from '@/components/group';
import { Photos } from '@/components/photos';
import { Share } from '@/components/share';
import { Dot } from '@/components/shell';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: (await requireGathering((await params).id)).g.title };
}

const everyText: Record<'week' | 'two' | 'month', Key> = { week: 'Every week', two: 'Every two weeks', month: 'Every month' };
const prompts: Record<string, Key> = { in: 'You’re going', maybe: 'You might go', no: 'You can’t make it' };

export default async function GatheringPage({ params }: Props) {
  const { user, g, isHost } = await requireGathering((await params).id);
  const t = await getT();
  const { all, circles } = await requireMember();
  const tz = g.timezone;
  const [rsvps, items, comments, photos, invited] = await Promise.all([
    rsvpsOf(g.id), itemsOf(g.id),
    sql`select c.id, c.user_id, c.body, c.created_at, u.name, u.photo from comments c join users u on u.id = c.user_id
      where c.gathering_id = ${g.id} order by c.created_at`,
    photosOf(g.id, { userId: user.id, isHost }),
    g.everyone ? [] : invitedTo(g.id),
  ]);
  const mine = rsvps.find((r) => r.user_id === user.id);
  const nameOf = (r: { user_id: string | null; name: string }) => (r.user_id === user.id ? t('You') : r.name);
  const who = (list: Rsvp[]) => (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
      {list.map((r) => (
        <li key={r.id} className="flex items-center gap-2"><Dot id={r.user_id ?? r.id} name={r.name} photo={r.photo} small /><span>{nameOf(r)}{r.party_size > 1 && ` +${r.party_size - 1}`}</span></li>
      ))}
    </ul>
  );
  const by = (a: string) => rsvps.filter((r) => r.answer === a);
  const going = by('in').reduce((n, r) => n + r.party_size, 0);
  const quietOnes = invited.filter((p) => !rsvps.some((r) => r.user_id === p.id));
  const open = !g.over && !g.cancelled_at;
  const size = mine?.party_size ?? 1;
  const link = `${APP_URL}/i/${g.guest_token}`;
  const box = 'grid size-11 place-items-center rounded border-2 border-ink text-[22px] font-bold';

  const album = (
    <section className="border-b border-rule py-5">
      <h2 className="mb-2.5 text-[20px] font-bold">{t('Photos and videos')}</h2>
      <Photos gatheringId={g.id} photos={photos} title={g.title} />
    </section>
  );

  return (
    <div className="pb-10">
      <Refresh />
      <PartyHero
        art={g.art} title={g.title}
        top={
          <div className="page relative flex justify-between font-sans">
            <a href={all ? (g.over ? '/memories' : '/') : `/go/${g.circle_id}${g.over ? '?to=/memories' : ''}`} className="flex min-h-12 items-center font-semibold underline underline-offset-4">{g.over ? t('Memories') : t('Back')}</a>
            {isHost && !g.cancelled_at && <Link href={`/g/${g.id}/edit`} className="flex min-h-12 items-center font-semibold underline underline-offset-4">{t('Change')}</Link>}
          </div>
        }
      >
        {g.cancelled_at ? t('This was cancelled') : <>{cap(longDate(g.starts_at, tz, t))}<br />{t('{start} until {end}', { start: timeOf(g.starts_at, tz, t), end: timeOf(g.ends_at, tz, t) })}</>}
      </PartyHero>
      <div className="text-white" style={{ background: sceneOf(g.art).deep }}>
        <div className="page py-4">
          <div className="flex items-center gap-3">
            <GroupPicture art={g.circle_art} className="size-11 border-2 border-white" />
            <p className="leading-tight"><strong>{circles.find((c) => c.id === g.circle_id)?.name ?? g.circle_name}</strong><br />{isHost ? t('You’re hosting') : t('Hosted by {name}', { name: g.host_name })}</p>
          </div>
          {g.every && <p className="mt-3 font-semibold">{t(everyText[g.every])}</p>}
          {g.place && <p className="mt-3">{g.place}. <a className="font-semibold underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.place)}`}>{t('Directions')}</a></p>}
          {g.note && <p className="mt-1 whitespace-pre-line">{g.note}</p>}
        </div>
      </div>

      <main className="page">
        {g.over && album}

        {open && (
          <section className="border-b-2 border-ink py-5">
            <h2 className="mb-2.5 text-[20px] font-bold">{t(mine ? prompts[mine.answer] : 'Are you going?')}</h2>
            <div className="grid grid-cols-3 gap-2">
              {[['in', t('I’m in')], ['maybe', t('Maybe')], ['no', t('Can’t')]].map(([v, label]) => (
                <form key={v} action={answer.bind(null, g.id, v, size)}>
                  <Tap aria-pressed={mine?.answer === v} className={`${mine?.answer === v ? 'btn-on' : 'btn-line'} w-full`}>{label}</Tap>
                </form>
              ))}
            </div>
            {mine?.answer === 'in' && (
              <div className="mt-4 flex items-center justify-between">
                <span className="font-semibold">{t('Counting you, how many?')}</span>
                <div className="flex items-center gap-1.5">
                  <form action={answer.bind(null, g.id, 'in', size - 1)}><Tap disabled={size <= 1} aria-label={t('One fewer')} className={`${box} disabled:opacity-40`}>−</Tap></form>
                  <span className="w-9 text-center text-[22px] font-extrabold">{size}</span>
                  <form action={answer.bind(null, g.id, 'in', size + 1)}><Tap disabled={size >= 20} aria-label={t('One more')} className={`${box} disabled:opacity-40`}>+</Tap></form>
                </div>
              </div>
            )}
          </section>
        )}

        {!g.cancelled_at && (
          <section className="border-b border-rule py-5">
            <h2 className="mb-1 text-[20px] font-bold">{t(g.over ? '{n} went' : '{n} going', { n: going })}</h2>
            {by('in').length ? who(by('in')) : <p>{t('Nobody yet.')}</p>}
            {by('maybe').length > 0 && <div className="mt-4"><strong>{t('Maybe')}</strong>{who(by('maybe'))}</div>}
            {by('no').length > 0 && <p className="mt-4">{t('Can’t make it: {names}', { names: by('no').map(nameOf).join(', ') })}</p>}
            {open && quietOnes.length > 0 && <p className="mt-1.5">{t('No answer yet: {names}', { names: quietOnes.map((p) => (p.id === user.id ? t('You') : p.name)).join(', ') })}</p>}
            {!g.everyone && <p className="mt-1.5 text-[16px] text-soft">{t('Only the people invited can see this.')}</p>}
          </section>
        )}

        {open && (
          <section className="border-b border-rule py-5">
            <h2 className="text-[20px] font-bold">{t('Who’s bringing what')}</h2>
            <ul>
              {items.map((i) => {
                const isMine = Boolean(mine && i.rsvp_id === mine.id);
                return (
                  <li key={i.id} className="flex min-h-12 items-center justify-between gap-3">
                    <span>{i.label}</span>
                    <span className="flex flex-none items-center gap-4">
                      {i.rsvp_id && <strong>{isMine ? t('You') : i.who}</strong>}
                      {(!i.rsvp_id || isMine) && (
                        <form action={claimItem.bind(null, g.id, i.id)}><Tap className="btn-text" aria-label={isMine ? t('Stop bringing {item}', { item: i.label }) : t('I’ll bring {item}', { item: i.label })}>{isMine ? t('Undo') : t('I’ll bring it')}</Tap></form>
                      )}
                      {isHost && <form action={removeItem.bind(null, g.id, i.id)}><Tap className="btn-text text-soft!" aria-label={t('Remove {name}', { name: i.label })}>{t('Remove')}</Tap></form>}
                    </span>
                  </li>
                );
              })}
            </ul>
            <Form action={addItem.bind(null, g.id)} clear className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2 [&>[role=status]]:col-span-2">
              <input name="label" aria-label={t('Something to bring')} placeholder={t('Ice, chairs, dessert')} maxLength={60} />
              <button className="btn-line">{t('Add')}</button>
            </Form>
          </section>
        )}

        {open && (
          <section className="border-b border-rule py-5">
            <h2 className="text-[20px] font-bold">{t('Invite more people')}</h2>
            <p className="mt-1 mb-3">{t('Anyone with the link can answer. They don’t need an account.')} <Link href={`/i/${g.guest_token}?preview`} className="font-semibold text-blue underline underline-offset-4">{t('See the invitation')}</Link></p>
            <Share url={link} text={`${t('You’re invited: {title}', { title: g.title })}, ${t('{date} at {time}', { date: shortDate(g.starts_at, tz, t), time: timeOf(g.starts_at, tz, t) })}.`}>{t('Text the invite link')}</Share>
            <a href={`/i/${g.guest_token}/calendar.ics`} className="btn-text mt-2">{t('Add to my calendar')}</a>
          </section>
        )}

        <section className="border-b border-rule py-5">
          <h2 className="text-[20px] font-bold">{t('Comments')}</h2>
          <ul className="my-2">
            {comments.map((c) => (
              <li key={c.id} className="flex items-start gap-3 py-2">
                <Dot id={c.user_id} name={c.name} photo={c.photo} />
                <p className="flex-1 whitespace-pre-line"><strong className="block">{c.user_id === user.id ? t('You') : c.name}</strong>{c.body}</p>
                {(c.user_id === user.id || isHost) && (
                  <form action={removeComment.bind(null, g.id, c.id)}><Tap className="-mt-2.5 btn-text text-soft!" confirm={t('Delete this comment?')} aria-label={t('Delete comment by {name}', { name: c.name })}>{t('Delete')}</Tap></form>
                )}
              </li>
            ))}
          </ul>
          <Form action={addComment.bind(null, g.id)} clear className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 [&>[role=status]]:col-span-2">
            <input name="body" aria-label={t('Write a comment')} placeholder={t('Say something')} maxLength={1000} autoComplete="off" />
            <button className="btn-line">{t('Send')}</button>
          </Form>
        </section>

        {!g.over && !g.cancelled_at && album}
      </main>
    </div>
  );
}
