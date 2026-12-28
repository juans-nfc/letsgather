import { getT } from '@/lib/lang';
import { createCircle } from '../../actions';
import { requireMember } from '@/lib/auth';
import { ART } from '@/components/art';
import { ArtPicker } from '@/components/fields';
import { Form, ZoneField } from '@/components/form';
import { Shell } from '@/components/shell';
import { titled } from '@/components/rich';

export const generateMetadata = titled('Start another group');

export default async function NewGroup() {
  const t = await getT();
  const { circles } = await requireMember();
  const free = Object.keys(ART).find((a) => !circles.some((c) => c.art === a)) ?? 'bonfire';
  return (
    <Shell title={t('Start another group')}>
      <Form action={createCircle} className="flex flex-col gap-5 py-6">
        <p>{t('Each group has its own people, calendar and photos. Nobody in one can see the other.')}</p>
        <div><label htmlFor="circle">{t('Group name')}</label><input id="circle" name="circle" placeholder={t('Close friends')} maxLength={40} required className="mt-1.5" /></div>
        <ArtPicker legend={t('Group picture')} value={free} />
        <ZoneField />
        <button className="btn">{t('Create the group')}</button>
      </Form>
    </Shell>
  );
}
