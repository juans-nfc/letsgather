import { getT } from '@/lib/lang';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { sendCode } from '../actions';
import { currentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Form } from '@/components/form';
import { HowItWorks } from '@/components/scenes';
import { Plain } from '@/components/shell';
import { titled } from '@/components/rich';

export const generateMetadata = titled('Sign in');

export default async function Login() {
  const t = await getT();
  if (await currentUser()) redirect('/');
  const join = (await cookies()).get('lg_join')?.value;
  const [circle] = join ? await sql`select name from circles where invite_token = ${join}` : [];
  return (
    <Plain title={circle ? t('Join {group}', { group: circle.name }) : t('Get your people together')}>
      <Form action={sendCode} className="flex flex-col gap-4">
        <div>
          <label htmlFor="phone">{t('Your mobile number')}</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="509 555 0142" required className="mt-1.5" />
        </div>
        <button className="btn">{t('Text me a code')}</button>
      </Form>
      <p className="mt-6 text-[16px] text-soft">{t('No password. We only text you the code, and any alerts you turn on yourself. Message and data rates may apply.')}</p>
      <h2 className="mt-9 mb-3 text-[24px] font-extrabold">{t('How it works')}</h2>
      <HowItWorks />
    </Plain>
  );
}
