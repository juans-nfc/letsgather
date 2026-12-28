import { createGathering } from '../actions';
import { requireMember } from '@/lib/auth';
import { dayOf } from '@/lib/time';
import { peopleIn } from '@/lib/queries';
import { Audience, GatheringFields } from '@/components/fields';
import { ART } from '@/components/art';
import { Form } from '@/components/form';
import { Shell } from '@/components/shell';

export const metadata = { title: 'Plan a gathering' };

const time = (t: string | undefined, fallback: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t ?? '') ? t! : fallback);

export default async function New({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user, circle } = await requireMember();
  const q = await searchParams;
  const today = dayOf(new Date(), circle.timezone);
  const people = await peopleIn(circle.id, user.id);
  const picked = (q.with ?? '').split(',').filter((id) => people.some((p) => p.id === id));
  return (
    <Shell title="Plan a gathering" over={circle.name}>
      <Form action={createGathering} className="flex flex-col gap-5 py-6">
        <GatheringFields min={today} v={{ title: q.title ?? '', day: q.day ?? '', start: time(q.start, '18:00'), end: time(q.end, '21:00'), place: '', note: '', art: Object.hasOwn(ART, q.art ?? '') ? q.art! : 'bonfire' }} />
        <Audience circle={circle.name} people={people} picked={picked.length ? picked : null} />
        <button className="btn">Send the invitation</button>
        <p className="text-[16px] text-soft">You can also invite people outside {circle.name} with a link on the next screen.</p>
      </Form>
    </Shell>
  );
}
