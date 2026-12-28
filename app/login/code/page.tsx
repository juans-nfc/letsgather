import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyCode } from '../../actions';
import { Form } from '@/components/form';
import { Plain } from '@/components/shell';

export const metadata = { title: 'Enter your code' };

export default async function Code() {
  const phone = (await cookies()).get('lg_phone')?.value;
  if (!phone) redirect('/login');
  return (
    <Plain title="Check your texts">
      <Form action={verifyCode} className="flex flex-col gap-4">
        <div>
          <label htmlFor="code">The 6 digits we sent to {phone}</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} autoFocus required className="mt-1.5 text-[28px]! font-bold tracking-[0.2em]" />
        </div>
        <button className="btn">Sign in</button>
      </Form>
      <p className="mt-6 text-[16px] text-soft">
        Nothing came? New numbers need an invite link from someone in the circle first. If you have one, open it again.
      </p>
      <Link href="/login" className="btn-text mt-1">Use a different number</Link>
    </Plain>
  );
}
