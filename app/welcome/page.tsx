import { getT } from '@/lib/lang';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { finishWelcome } from '../actions';
import { circlesOf, requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ProfileFields } from '@/components/fields';
import { Form, ZoneField } from '@/components/form';
import { Plain } from '@/components/shell';
import { titled } from '@/components/rich';

export const generateMetadata = titled('Welcome');

export default async function Welcome() {
  const t = await getT();
  const user = await requireUser();
  const circles = await circlesOf(user.id);
  if (user.name && circles.length) redirect('/');
  const join = (await cookies()).get('lg_join')?.value;
  const [invited] = join ? await sql`select name from circles where invite_token = ${join}` : [];
  return (
    <Plain title={invited ? t('Join {group}', { group: invited.name }) : t('Start your group')}>
      <Form action={finishWelcome} className="flex flex-col gap-5">
        <ProfileFields name={user.name} month={user.birth_month} day={user.birth_day} />
        {!invited && !circles.length && (
          <div>
            <label htmlFor="circle">{t('Name your group')}</label>
            <p className="font-normal text-soft">{t('Like Family or Close friends. You can change it later, and start more groups.')}</p>
            <input id="circle" name="circle" placeholder={t('Family')} maxLength={40} required className="mt-1.5" />
          </div>
        )}
        <ZoneField />
        <button className="btn">{invited ? t('Join') : t('Get started')}</button>
      </Form>
    </Plain>
  );
}
