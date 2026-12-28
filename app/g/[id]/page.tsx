import Link from 'next/link';
import { addComment, addItem, answer, claimItem, removeComment, removeItem } from '../../actions';
import { requireGathering } from '@/lib/auth';
import { sql } from '@/lib/db';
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

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: (await requireGathering((await params).id)).g.title };
}

const who = (list: Rsvp[], me: string) =>
  list.map((r) => (r.user_id === me ? 'You' : r.name) + (r.party_size > 1 ? ` +${r.party_size - 1}` : '')).join(', ');
const prompts: Record<string, string> = { in: 'You’re going', maybe: 'You might go', no: 'You can’t make it' };

export default async function GatheringPage({ params }: Props) {
  const { user, g, isHost } = await requireGathering((await params).id);
  const tz = g.timezone;
  const [rsvps, items, comments, photos, invited] = await Promise.all([
    rsvpsOf(g.id), itemsOf(g.id),
    sql`select c.id, c.user_id, c.body, c.created_at, u.name from comments c join users u on u.id = c.user_id
      where c.gathering_id = ${g.id} order by c.created_at`,
    photosOf(g.id, { userId: user.id, isHost }),
    g.everyone ? [] : invitedTo(g.id),
  ]);
  const mine = rsvps.find((r) => r.user_id === user.id);
  const by = (a: string) => rsvps.filter((r) => r.answer === a);
  const going = by('in').reduce((n, r) => n + r.party_size, 0);
  const quietOnes = invited.filter((p) => !rsvps.some((r) => r.user_id === p.id));
  const open = !g.over && !g.cancelled_at;
  const size = mine?.party_size ?? 1;
  const link = `${APP_URL}/i/${g.guest_token}`;
  const box = 'grid size-11 place-items-center rounded border-2 border-ink text-[22px] font-bold';

  const album = (
    <section className="border-b border-rule py-5">
      <h2 className="mb-2.5 text-[20px] font-bold">Photos</h2>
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
            <a href={`/go/${g.circle_id}${g.over ? '?to=/memories' : ''}`} className="flex min-h-12 items-center font-semibold underline underline-offset-4">{g.over ? 'Memories' : 'Back'}</a>
            {isHost && !g.cancelled_at && <Link href={`/g/${g.id}/edit`} className="flex min-h-12 items-center font-semibold underline underline-offset-4">Change</Link>}
          </div>
        }
      >
        {g.cancelled_at ? 'This was cancelled' : <>{longDate(g.starts_at, tz)}<br />{timeOf(g.starts_at, tz)} until {timeOf(g.ends_at, tz)}</>}
      </PartyHero>
      <div className="text-white" style={{ background: sceneOf(g.art).deep }}>
        <div className="page py-4">
          <div className="flex items-center gap-3">
            <GroupPicture art={g.circle_art} className="size-11 border-2 border-white" />
            <p className="leading-tight"><strong>{g.circle_name}</strong><br />Hosted by {isHost ? 'you' : g.host_name}</p>
          </div>
          {g.place && <p className="mt-3">{g.place}. <a className="font-semibold underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.place)}`}>Directions</a></p>}
          {g.note && <p className="mt-1 whitespace-pre-line">{g.note}</p>}
        </div>
      </div>

      <main className="page">
        {g.over && album}

        {open && (
          <section className="border-b-2 border-ink py-5">
            <h2 className="mb-2.5 text-[20px] font-bold">{mine ? prompts[mine.answer] : 'Are you going?'}</h2>
            <div className="grid grid-cols-3 gap-2">
              {[['in', 'I’m in'], ['maybe', 'Maybe'], ['no', 'Can’t']].map(([v, label]) => (
                <form key={v} action={answer.bind(null, g.id, v, size)}>
                  <Tap aria-pressed={mine?.answer === v} className={`${mine?.answer === v ? 'btn-on' : 'btn-line'} w-full`}>{label}</Tap>
                </form>
              ))}
            </div>
            {mine?.answer === 'in' && (
              <div className="mt-4 flex items-center justify-between">
                <span className="font-semibold">Counting you, how many?</span>
                <div className="flex items-center gap-1.5">
                  <form action={answer.bind(null, g.id, 'in', size - 1)}><Tap disabled={size <= 1} aria-label="One fewer" className={`${box} disabled:opacity-40`}>−</Tap></form>
                  <span className="w-9 text-center text-[22px] font-extrabold">{size}</span>
                  <form action={answer.bind(null, g.id, 'in', size + 1)}><Tap disabled={size >= 20} aria-label="One more" className={`${box} disabled:opacity-40`}>+</Tap></form>
                </div>
              </div>
            )}
          </section>
        )}

        {!g.cancelled_at && (
          <section className="border-b border-rule py-5">
            <h2 className="mb-1 text-[20px] font-bold">{going} {g.over ? 'went' : 'going'}</h2>
            <p>{who(by('in'), user.id) || 'Nobody yet.'}</p>
            {by('maybe').length > 0 && <p className="mt-1.5"><strong>Maybe:</strong> {who(by('maybe'), user.id)}</p>}
            {by('no').length > 0 && <p className="mt-1.5"><strong>Can’t:</strong> {by('no').map((r) => (r.user_id === user.id ? 'You' : r.name)).join(', ')}</p>}
            {open && quietOnes.length > 0 && <p className="mt-1.5"><strong>No answer yet:</strong> {quietOnes.map((p) => (p.id === user.id ? 'You' : p.name)).join(', ')}</p>}
            {!g.everyone && <p className="mt-1.5 text-[16px] text-soft">Only the people invited can see this.</p>}
          </section>
        )}

        {open && (
          <section className="border-b border-rule py-5">
            <h2 className="text-[20px] font-bold">Who’s bringing what</h2>
            <ul>
              {items.map((i) => {
                const isMine = Boolean(mine && i.rsvp_id === mine.id);
                return (
                  <li key={i.id} className="flex min-h-12 items-center justify-between gap-3">
                    <span>{i.label}</span>
                    <span className="flex flex-none items-center gap-4">
                      {i.rsvp_id && <strong>{isMine ? 'You' : i.who}</strong>}
                      {(!i.rsvp_id || isMine) && (
                        <form action={claimItem.bind(null, g.id, i.id)}><Tap className="btn-text" aria-label={isMine ? `Stop bringing ${i.label}` : `I’ll bring ${i.label}`}>{isMine ? 'Undo' : 'I’ll bring it'}</Tap></form>
                      )}
                      {isHost && <form action={removeItem.bind(null, g.id, i.id)}><Tap className="btn-text text-soft!" aria-label={`Remove ${i.label}`}>Remove</Tap></form>}
                    </span>
                  </li>
                );
              })}
            </ul>
            <Form action={addItem.bind(null, g.id)} clear className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2 [&>[role=status]]:col-span-2">
              <input name="label" aria-label="Something to bring" placeholder="Ice, chairs, dessert" maxLength={60} />
              <button className="btn-line">Add</button>
            </Form>
          </section>
        )}

        {open && (
          <section className="border-b border-rule py-5">
            <h2 className="text-[20px] font-bold">Invite more people</h2>
            <p className="mt-1 mb-3">Anyone with the link can answer. They don’t need an account. <Link href={`/i/${g.guest_token}?preview`} className="font-semibold text-blue underline underline-offset-4">See the invitation</Link></p>
            <Share url={link} text={`You’re invited: ${g.title}, ${shortDate(g.starts_at, tz)} at ${timeOf(g.starts_at, tz)}.`}>Text the invite link</Share>
            <a href={`/i/${g.guest_token}/calendar.ics`} className="btn-text mt-2">Add to my calendar</a>
          </section>
        )}

        <section className="border-b border-rule py-5">
          <h2 className="text-[20px] font-bold">Comments</h2>
          <ul className="my-2">
            {comments.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3 py-1.5">
                <p className="whitespace-pre-line"><strong>{c.user_id === user.id ? 'You' : c.name}</strong> {c.body}</p>
                {(c.user_id === user.id || isHost) && (
                  <form action={removeComment.bind(null, g.id, c.id)}><Tap className="-my-2.5 btn-text text-soft!" confirm="Delete this comment?" aria-label={`Delete comment by ${c.name}`}>Delete</Tap></form>
                )}
              </li>
            ))}
          </ul>
          <Form action={addComment.bind(null, g.id)} clear className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 [&>[role=status]]:col-span-2">
            <input name="body" aria-label="Write a comment" placeholder="Say something" maxLength={1000} autoComplete="off" />
            <button className="btn-line">Send</button>
          </Form>
        </section>

        {!g.over && !g.cancelled_at && album}
      </main>
    </div>
  );
}
