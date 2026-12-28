import { cap } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { saveSignal } from '../actions';
import { requireMember } from '@/lib/auth';
import { addDays, dayOf, fullDay, weekday } from '@/lib/time';
import { Form } from '@/components/form';
import { Shell } from '@/components/shell';
import { titled } from '@/components/rich';

export const generateMetadata = titled('When are you free?');

export default async function SignalPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const t = await getT();
  const { circle, all } = await requireMember();
  const today = dayOf(new Date(), circle.timezone);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const d = (await searchParams).d ?? '';
  return (
    <Shell title={t('When are you free?')}>
      <Form action={saveSignal} className="flex flex-col gap-5 py-6">
        <fieldset>
          <legend>{t('What should people know?')}</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            {[['invite', t('I’m free')], ['host', t('I’ll host')]].map(([v, l], i) => (
              <label key={v} className="relative cursor-pointer">
                <input type="radio" name="kind" value={v} defaultChecked={!i} className="peer sr-only" />
                <span className="btn-line w-full peer-checked:bg-blue peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="day">{t('Day')}</label>
          <select id="day" name="day" defaultValue={days.includes(d) ? d : today} className="mt-1.5">
            {days.map((d, i) => (
              <option key={d} value={d}>{i === 0 ? t('Today') : i === 1 ? t('Tomorrow') : cap(weekday(d, t, 'long'))}, {fullDay(d, t)}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="from">{t('From (optional)')}</label><input id="from" name="from" type="time" className="mt-1.5" /></div>
          <div><label htmlFor="until">{t('Until (optional)')}</label><input id="until" name="until" type="time" className="mt-1.5" /></div>
        </div>
        {all && <p>{t('This goes to all your groups.')}</p>}
        <button className="btn">{t('Let everyone know')}</button>
      </Form>
    </Shell>
  );
}
