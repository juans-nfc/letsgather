import { createCircle } from '../../actions';
import { requireMember } from '@/lib/auth';
import { ART } from '@/components/art';
import { ArtPicker } from '@/components/fields';
import { Form, ZoneField } from '@/components/form';
import { Shell } from '@/components/shell';

export const metadata = { title: 'Start a group' };

export default async function NewGroup() {
  const { circles } = await requireMember();
  const free = Object.keys(ART).find((a) => !circles.some((c) => c.art === a)) ?? 'bonfire';
  return (
    <Shell title="Start another group">
      <Form action={createCircle} className="flex flex-col gap-5 py-6">
        <p>Each group has its own people, calendar and photos. Nobody in one can see the other.</p>
        <div><label htmlFor="circle">Group name</label><input id="circle" name="circle" placeholder="Close friends" maxLength={40} required className="mt-1.5" /></div>
        <ArtPicker legend="Group picture" value={free} />
        <ZoneField />
        <button className="btn">Create the group</button>
      </Form>
    </Shell>
  );
}
