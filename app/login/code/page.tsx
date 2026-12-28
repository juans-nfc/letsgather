import { getT } from '@/lib/lang';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyCode } from '../../actions';
import { Form } from '@/components/form';
import { Plain } from '@/components/shell';
import { titled } from '@/components/rich';

export const generateMetadata = titled('Enter your code');

export default async function Code() {
  const t = await getT();
  const phone = (await cookies()).get('lg_phone')?.value;
  if (!phone) redirect('/login');
  return (
    <Plain title={t('Check your texts')}>
      <Form action={verifyCode} className="flex flex-col gap-4">
        <div>
          <label htmlFor="code">{t('The 6 digits we sent to {phone}', { phone })}</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} autoFocus required className="mt-1.5 text-[28px]! font-bold tracking-[0.2em]" />
        </div>
        <button className="btn">{t('Sign in')}</button>
      </Form>
      <p className="mt-6 text-[16px] text-soft">
        {t('Nothing came? New numbers need an invite link from someone in the group first. If you have one, open it again.')}
      </p>
      <Link href="/login" className="btn-text mt-1">{t('Use a different number')}</Link>
    </Plain>
  );
}
