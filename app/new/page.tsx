import Link from 'next/link';
import { createGathering } from '../actions';
import { requireMember } from '@/lib/auth';
import { getT } from '@/lib/lang';
import { peopleIn } from '@/lib/queries';
import { dayOf } from '@/lib/time';
import { ART } from '@/components/art';
import { Audience, GatheringFields } from '@/components/fields';
import { Form } from '@/components/form';
import { GroupPicture } from '@/components/group';
import { titled } from '@/components/rich';
import { Shell } from '@/components/shell';

export const generateMetadata = titled('Plan a gathering');

const time = (v: string | undefined, fallback: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v ?? '') ? v! : fallback);

export default async function New({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const { user, circle, circles, all } = await requireMember(q.group);
  const t = await getT();

  // From "All my groups", a gathering still belongs to one of them.
  if (all) {
    const keep = Object.entries(q).filter((e): e is [string, string] => typeof e[1] === 'string');
    return (
      <Shell title={t('Which group is it for?')}>
        <ul className="flex flex-col gap-3 py-6">
          {circles.map((c) => (
            <li key={c.id}>
              <Link href={`/new?${new URLSearchParams([...keep, ['group', c.id]])}`} className="flex items-center gap-4 rounded-2xl border-2 border-ink p-3 hover:bg-sun/30">
                <GroupPicture art={c.art} className="size-20" />
                <span><strong className="block text-[21px] leading-tight font-extrabold">{c.name}</strong>{c.size === 1 ? t('Just you') : t('{n} people', { n: c.size })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Shell>
    );
  }

  const today = dayOf(new Date(), circle.timezone);
  const people = await peopleIn([circle.id], user.id);
  const picked = (q.with ?? '').split(',').filter((id) => people.some((p) => p.id === id));
  return (
    <Shell title={t('Plan a gathering')} over={circles.length > 1 ? t('For {group}', { group: circle.name }) : undefined}>
      <Form action={createGathering} className="flex flex-col gap-5 py-6">
        <input type="hidden" name="group" value={circle.id} />
        <GatheringFields min={today} repeat v={{ title: q.title ?? '', day: q.day ?? '', start: time(q.start, '18:00'), end: time(q.end, '21:00'), place: '', note: '', art: Object.hasOwn(ART, q.art ?? '') ? q.art! : 'bonfire' }} />
        <Audience circle={circle.name} people={people} picked={picked.length ? picked : null} />
        <button className="btn">{t('Send the invitation')}</button>
        <p className="text-[16px] text-soft">{t('You can also invite people outside {group} with a link on the next screen.', { group: circle.name })}</p>
      </Form>
    </Shell>
  );
}
