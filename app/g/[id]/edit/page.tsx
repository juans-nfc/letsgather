import { redirect } from 'next/navigation';
import { cancelGathering, updateGathering } from '../../../actions';
import { requireGathering } from '@/lib/auth';
import { clockOf, dayOf } from '@/lib/time';
import { invitedTo, peopleIn } from '@/lib/queries';
import { Audience, GatheringFields } from '@/components/fields';
import { Form, Tap } from '@/components/form';
import { Shell } from '@/components/shell';

export const metadata = { title: 'Change gathering' };

export default async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { g, isHost } = await requireGathering((await params).id);
  if (!isHost) redirect(`/g/${g.id}`);
  const tz = g.timezone;
  const [people, invited] = await Promise.all([peopleIn(g.circle_id, g.host_id), invitedTo(g.id)]);
  return (
    <Shell title="Change details" over={g.title}>
      <Form action={updateGathering.bind(null, g.id)} className="flex flex-col gap-5 py-6">
        <GatheringFields v={{ ...g, day: dayOf(g.starts_at, tz), start: clockOf(g.starts_at, tz), end: clockOf(g.ends_at, tz) }} />
        <Audience circle={g.circle_name} people={people} picked={g.everyone ? null : invited.map((p) => p.id)} />
        <button className="btn">Save changes</button>
        <p className="text-[16px] text-soft">If the time or place changes, everyone who’s coming gets an alert. Guests who used the link need a text from you.</p>
      </Form>
      {!g.over && !g.cancelled_at && (
        <form action={cancelGathering.bind(null, g.id)} className="border-t border-rule py-3">
          <Tap className="btn-text text-red!" confirm={`Cancel ${g.title}? Everyone who’s coming will be told.`}>Cancel this gathering</Tap>
        </form>
      )}
    </Shell>
  );
}
