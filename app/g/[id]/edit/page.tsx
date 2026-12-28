import { redirect } from 'next/navigation';
import { cancelGathering, stopRepeating, updateGathering } from '../../../actions';
import { requireGathering } from '@/lib/auth';
import { getT } from '@/lib/lang';
import { invitedTo, peopleIn } from '@/lib/queries';
import { clockOf, dayOf } from '@/lib/time';
import { Audience, GatheringFields } from '@/components/fields';
import { Form, Tap } from '@/components/form';
import { titled } from '@/components/rich';
import { Shell } from '@/components/shell';

export const generateMetadata = titled('Change details');

export default async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { g, isHost } = await requireGathering((await params).id);
  if (!isHost) redirect(`/g/${g.id}`);
  const t = await getT();
  const tz = g.timezone;
  const [people, invited] = await Promise.all([peopleIn([g.circle_id], g.host_id), invitedTo(g.id)]);
  const open = !g.over && !g.cancelled_at;
  return (
    <Shell title={t('Change details')} over={g.title}>
      <Form action={updateGathering.bind(null, g.id)} className="flex flex-col gap-5 py-6">
        <GatheringFields v={{ ...g, day: dayOf(g.starts_at, tz), start: clockOf(g.starts_at, tz), end: clockOf(g.ends_at, tz) }} />
        <Audience circle={g.circle_name} people={people} picked={g.everyone ? null : invited.map((p) => p.id)} />
        {g.every && !g.over && (
          <fieldset>
            <legend>{t('This one repeats. What should change?')}</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              {[['one', t('Only this date')], ['later', t('This and all later dates')]].map(([v, label], i) => (
                <label key={v} className="relative flex cursor-pointer">
                  <input type="radio" name="scope" value={v} defaultChecked={!i} className="peer sr-only" />
                  <span className="btn-line w-full peer-checked:bg-blue peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <button className="btn">{t('Save changes')}</button>
        <p className="text-[16px] text-soft">{t('If the time or place changes, everyone who’s coming gets an alert. Guests who used the link need a text from you.')}</p>
      </Form>
      {open && (
        <div className="border-t border-rule py-3">
          <form action={cancelGathering.bind(null, g.id)}>
            <Tap className="btn-text text-red!" confirm={t('Cancel {title}? Everyone who’s coming will be told.', { title: g.title })}>{g.every ? t('Cancel only this date') : t('Cancel this gathering')}</Tap>
          </form>
          {g.every && (
            <form action={stopRepeating.bind(null, g.id)}>
              <Tap className="btn-text text-red!" confirm={t('Remove every date after this one?')}>{t('Stop repeating after this date')}</Tap>
            </form>
          )}
        </div>
      )}
    </Shell>
  );
}
