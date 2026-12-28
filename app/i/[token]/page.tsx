import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { guestClaim } from '../../actions';
import { currentUser, gatheringByLink, guestRsvp } from '@/lib/auth';
import { sql } from '@/lib/db';
import { itemsOf, photosOf } from '@/lib/queries';
import { longDate, timeOf } from '@/lib/time';
import { garland, sceneOf } from '@/components/art';
import { Tap } from '@/components/form';
import { GuestAnswer } from '@/components/guest-answer';
import { Photos } from '@/components/photos';

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await gatheringByLink((await params).token);
  if (!g) return { title: 'Invitation' };
  const description = `${longDate(g.starts_at, g.timezone)} at ${timeOf(g.starts_at, g.timezone)}. ${g.host_name} invited you.`;
  return {
    title: { absolute: g.title }, description, manifest: null,
    openGraph: { title: g.title, description, images: [{ url: `/i/${g.guest_token}/card.png`, width: 1200, height: 630 }] },
  };
}

export default async function Invitation({ params, searchParams }: Props) {
  const { token } = await params;
  const g = await gatheringByLink(token);
  if (!g) {
    return <main className="mx-auto max-w-md px-6 py-16 font-party"><h1 className="text-[34px] font-extrabold">This invitation isn’t here</h1><p className="mt-2">Check that the whole link was copied, or ask for it again.</p></main>;
  }
  const preview = 'preview' in (await searchParams);
  const user = await currentUser();
  if (user && !preview) {
    const [m] = await sql`select 1 from gatherings g where g.id = ${g.id} and can_see(g, ${user.id})`;
    if (m) redirect(`/g/${g.id}`);
  }
  const guest = preview ? null : await guestRsvp(g.id);
  const [[{ going }], items, photos] = await Promise.all([
    sql`select coalesce(sum(party_size), 0)::int as going from rsvps where gathering_id = ${g.id} and answer = 'in'`,
    itemsOf(g.id), guest ? photosOf(g.id, { rsvpId: guest.id }) : [],
  ]);
  const s = sceneOf(g.art);
  const tz = g.timezone;
  const open = !g.over && !g.cancelled_at;
  const coming = guest && guest.answer !== 'no';

  return (
    <div className="flex min-h-dvh flex-col bg-white font-party" style={{ '--sky': s.sky, '--deep': s.deep, color: s.deep } as React.CSSProperties}>
      <header className="relative overflow-hidden text-center text-white" style={{ background: s.sky }}>
        <svg aria-hidden="true" className="absolute inset-x-0 top-0 h-[110px] w-full">
          <defs><pattern id="garland" width="390" height="110" patternUnits="userSpaceOnUse" dangerouslySetInnerHTML={{ __html: garland }} /></defs>
          <rect width="100%" height="110" fill="url(#garland)" />
        </svg>
        <div className="relative mx-auto max-w-xl px-5 pt-[122px]">
          <h1 className="text-[clamp(40px,12.500vw,64px)] leading-[0.98] font-extrabold">{g.title}</h1>
          <p className="mt-3 text-[20px] leading-snug font-bold">{longDate(g.starts_at, tz)}<br />{timeOf(g.starts_at, tz)} until {timeOf(g.ends_at, tz)}</p>
        </div>
        <div className="relative mt-3">
          <div className="absolute inset-x-[-10%] bottom-0 h-[74px] rounded-t-[50%]" style={{ background: s.ground }} />
          <svg viewBox="0 0 390 250" aria-hidden="true" className="relative mx-auto block h-[250px] w-full max-w-[390px]" dangerouslySetInnerHTML={{ __html: s.svg }} />
        </div>
      </header>

      <section className="text-white" style={{ background: s.deep }}>
        <div className="mx-auto max-w-xl px-5 py-6">
          {g.cancelled_at ? <p className="text-[22px] font-bold">{g.host_name} had to cancel this one.</p>
            : g.over && !guest ? <p className="text-[22px] font-bold">This one already happened.</p>
            : g.over ? <p className="text-[22px] font-bold">Thanks for coming, {guest!.guest_name}. Add your photos below.</p>
            : preview ? <p className="text-[18px]">This is what guests see. Their buttons to answer go here.</p>
            : <GuestAnswer key={guest?.answer ?? 'new'} token={token} going={going} host={g.host_name}
                guest={guest && { name: guest.guest_name, answer: guest.answer, size: guest.party_size }} />}
        </div>
      </section>

      <main className="mx-auto w-full max-w-xl px-5 pt-6 pb-12 text-[18px]">
        <p className="font-bold">{g.host_name} is hosting</p>
        {g.note && <p className="mt-1 whitespace-pre-line">{g.note}</p>}
        {g.place && <p className="mt-3">{g.place}. <a className="font-bold underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.place)}`}>Directions</a></p>}
        {open && <a href={`/i/${token}/calendar.ics`} className="mt-4 flex min-h-13 items-center justify-center rounded-[10px] border-2 border-(--deep) font-bold">Add to my calendar</a>}

        {open && items.length > 0 && (
          <section className="mt-7">
            <h2 className="text-[22px] font-extrabold">Who’s bringing what</h2>
            <ul>
              {items.map((i) => (
                <li key={i.id} className="flex min-h-12 items-center justify-between gap-4">
                  <span>{i.label}</span>
                  {i.rsvp_id && i.rsvp_id !== guest?.id ? <strong>{i.who}</strong>
                    : coming ? <form action={guestClaim.bind(null, token, i.id)}><Tap className="min-h-11 font-bold underline underline-offset-4">{i.rsvp_id ? 'You. Undo' : 'I’ll bring it'}</Tap></form>
                    : <span>Still needed</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {guest && !g.cancelled_at && (
          <section className="mt-7 [&_.btn-line]:rounded-[10px] [&_.btn-line]:border-(--deep) [&_.btn-line]:text-(--deep)">
            <h2 className="mb-2 text-[22px] font-extrabold">Photos</h2>
            {open && <p className="mb-3">Keep this link. After the party, it’s where everyone’s photos go.</p>}
            <Photos gatheringId={g.id} photos={photos} title={g.title} />
          </section>
        )}
      </main>
    </div>
  );
}
