import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { sendCode } from '../actions';
import { currentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { Form } from '@/components/form';
import { HowItWorks } from '@/components/scenes';
import { Plain } from '@/components/shell';

export const metadata = { title: 'Sign in' };

export default async function Login() {
  if (await currentUser()) redirect('/');
  const join = (await cookies()).get('lg_join')?.value;
  const [circle] = join ? await sql`select name from circles where invite_token = ${join}` : [];
  return (
    <Plain title={circle ? `Join ${circle.name}` : 'Get your people together'}>
      <Form action={sendCode} className="flex flex-col gap-4">
        <div>
          <label htmlFor="phone">Your mobile number</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="509 555 0142" required className="mt-1.5" />
        </div>
        <button className="btn">Text me a code</button>
      </Form>
      <p className="mt-6 text-[16px] text-soft">No password. We only text you the code, and any alerts you turn on yourself. Message and data rates may apply.</p>
      <h2 className="mt-9 mb-3 text-[24px] font-extrabold">How it works</h2>
      <HowItWorks />
    </Plain>
  );
}
