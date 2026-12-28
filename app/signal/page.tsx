import { saveSignal } from '../actions';
import { requireMember } from '@/lib/auth';
import { addDays, dayOf, weekday } from '@/lib/time';
import { Form } from '@/components/form';
import { Shell } from '@/components/shell';

export const metadata = { title: 'I’m around' };

export default async function SignalPage() {
  const { circle } = await requireMember();
  const today = dayOf(new Date(), circle.timezone);
  return (
    <Shell title="I’m around" over={circle.name}>
      <Form action={saveSignal} className="flex flex-col gap-5 py-6">
        <fieldset>
          <legend>What works for you?</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            {[['invite', 'Invite me'], ['host', 'I’ll host']].map(([v, l], i) => (
              <label key={v} className="relative cursor-pointer">
                <input type="radio" name="kind" value={v} defaultChecked={!i} className="peer sr-only" />
                <span className="btn-line w-full peer-checked:bg-blue peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="day">Day</label>
          <select id="day" name="day" className="mt-1.5">
            {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d, i) => (
              <option key={d} value={d}>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : weekday(d, 'long')}, the {Number(d.slice(8))}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="from">From (optional)</label><input id="from" name="from" type="time" className="mt-1.5" /></div>
          <div><label htmlFor="until">Until (optional)</label><input id="until" name="until" type="time" className="mt-1.5" /></div>
        </div>
        <button className="btn">Tell {circle.name}</button>
      </Form>
    </Shell>
  );
}
