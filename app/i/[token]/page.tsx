import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { guestClaim } from '../../actions';
import { currentUser, gatheringByLink, guestRsvp } from '@/lib/auth';
import { sql } from '@/lib/db';
import { cap } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { itemsOf, photosOf } from '@/lib/queries';
import { longDate, timeOf } from '@/lib/time';
import { sceneOf } from '@/components/art';
import { Tap } from '@/components/form';
import { GuestAnswer } from '@/components/guest-answer';
import { LangSwitch } from '@/components/lang-switch';
import { PartyHero } from '@/components/scenes';
import { Photos } from '@/components/photos';

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await gatheringByLink((await params).token);
  const t = await getT();
  if (!g) return { title: t('Invitation') };
  const description = `${cap(t('{date} at {time}', { date: longDate(g.starts_at, g.timezone, t), time: timeOf(g.starts_at, g.timezone, t) }))} · ${t('{name} invited you.', { name: g.host_name })}`;
  return {
    title: { absolute: g.title }, description, manifest: null,
    openGraph: { title: g.title, description, images: [{ url: `/i/${g.guest_token}/card.png`, width: 1200, height: 630 }] },
  };
}

export default async function Invitation({ params, searchParams }: Props) {
  const { token } = await params;
  const t = await getT();
  const g = await gatheringByLink(token);
  if (!g) {
    return <main className="mx-auto max-w-md px-6 py-16 font-party"><h1 className="text-[34px] font-extrabold">{t('This invitation isn’t here')}</h1><p className="mt-2">{t('Check that the whole link was copied, or ask for it again.')}</p></main>;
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
      <PartyHero art={g.art} title={g.title}>{cap(longDate(g.starts_at, tz, t))}<br />{t('{start} until {end}', { start: timeOf(g.starts_at, tz, t), end: timeOf(g.ends_at, tz, t) })}</PartyHero>

      <section className="text-white" style={{ background: s.deep }}>
        <div className="mx-auto max-w-xl px-5 py-6">
          {g.cancelled_at ? <p className="text-[22px] font-bold">{t('{name} had to cancel this one.', { name: g.host_name })}</p>
            : g.over && !guest ? <p className="text-[22px] font-bold">{t('This one already happened.')}</p>
            : g.over ? <p className="text-[22px] font-bold">{t('Thanks for coming, {name}. Add your photos and videos below.', { name: guest!.guest_name })}</p>
            : preview ? <p className="text-[18px]">{t('This is what guests see. Their buttons to answer go here.')}</p>
            : <GuestAnswer key={guest?.answer ?? 'new'} token={token} going={going} host={g.host_name}
                guest={guest && { name: guest.guest_name, answer: guest.answer, size: guest.party_size }} />}
        </div>
      </section>

      <main className="mx-auto w-full max-w-xl px-5 pt-6 pb-12 text-[18px]">
        <p className="font-bold">{t('{name} is hosting', { name: g.host_name })}</p>
        {g.note && <p className="mt-1 whitespace-pre-line">{g.note}</p>}
        {g.place && <p className="mt-3">{g.place}. <a className="font-bold underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.place)}`}>{t('Directions')}</a></p>}
        {open && <a href={`/i/${token}/calendar.ics`} className="mt-4 flex min-h-13 items-center justify-center rounded-[10px] border-2 border-(--deep) font-bold">{t('Add to my calendar')}</a>}

        {open && items.length > 0 && (
          <section className="mt-7">
            <h2 className="text-[22px] font-extrabold">{t('Who’s bringing what')}</h2>
            <ul>
              {items.map((i) => (
                <li key={i.id} className="flex min-h-12 items-center justify-between gap-4">
                  <span>{i.label}</span>
                  {i.rsvp_id && i.rsvp_id !== guest?.id ? <strong>{i.who}</strong>
                    : coming ? <form action={guestClaim.bind(null, token, i.id)}><Tap className="min-h-11 font-bold underline underline-offset-4">{i.rsvp_id ? t('You. Undo') : t('I’ll bring it')}</Tap></form>
                    : <span>{t('Still needed')}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <LangSwitch className="mt-5 min-h-11 font-bold underline underline-offset-4" />
        {guest && !g.cancelled_at && (
          <section className="mt-7 [&_.btn-line]:rounded-[10px] [&_.btn-line]:border-(--deep) [&_.btn-line]:text-(--deep)">
            <h2 className="mb-2 text-[22px] font-extrabold">{t('Photos and videos')}</h2>
            {open && <p className="mb-3">{t('Keep this link. After the party, it’s where everyone’s photos go.')}</p>}
            <Photos gatheringId={g.id} photos={photos} title={g.title} />
          </section>
        )}
      </main>
    </div>
  );
}
