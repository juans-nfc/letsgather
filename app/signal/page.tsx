import { saveSignal } from '../actions';
import { requireMember } from '@/lib/auth';
import { addDays, dayOf, fullDay, weekday } from '@/lib/time';
import { Form } from '@/components/form';
import { Shell } from '@/components/shell';

export const metadata = { title: 'When are you free?' };

export default async function SignalPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { circle } = await requireMember();
  const today = dayOf(new Date(), circle.timezone);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const d = (await searchParams).d ?? '';
  return (
    <Shell title="When are you free?" over={circle.name}>
      <Form action={saveSignal} className="flex flex-col gap-5 py-6">
        <fieldset>
          <legend>What should people know?</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            {[['invite', 'I’m free'], ['host', 'I’ll host']].map(([v, l], i) => (
              <label key={v} className="relative cursor-pointer">
                <input type="radio" name="kind" value={v} defaultChecked={!i} className="peer sr-only" />
                <span className="btn-line w-full peer-checked:bg-blue peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="day">Day</label>
          <select id="day" name="day" defaultValue={days.includes(d) ? d : today} className="mt-1.5">
            {days.map((d, i) => (
              <option key={d} value={d}>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : weekday(d, 'long')}, {fullDay(d)}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="from">From (optional)</label><input id="from" name="from" type="time" className="mt-1.5" /></div>
          <div><label htmlFor="until">Until (optional)</label><input id="until" name="until" type="time" className="mt-1.5" /></div>
        </div>
        <button className="btn">Let everyone know</button>
      </Form>
    </Shell>
  );
}
