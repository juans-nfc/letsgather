import { cap } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import type { Person } from '@/lib/queries';
import { monthNames } from '@/lib/time';
import { ART } from './art';
import { Dot } from './shell';

export async function ProfileFields({ name, month, day }: { name?: string | null; month?: number | null; day?: number | null }) {
  const t = await getT();
  return (
    <>
      <div>
        <label htmlFor="name">{t('Your name')}</label>
        <input id="name" name="name" defaultValue={name ?? ''} autoComplete="given-name" maxLength={40} required className="mt-1.5" />
      </div>
      <fieldset>
        <legend>{t('Birthday (optional)')}</legend>
        <div className="mt-1.5 grid grid-cols-[2fr_1fr] gap-2">
          <select name="month" aria-label={t('Month')} defaultValue={month ?? ''}>
            <option value="">{t('Month')}</option>
            {monthNames(t).map((m, i) => <option key={m} value={i + 1}>{cap(m)}</option>)}
          </select>
          <select name="day" aria-label={t('Day')} defaultValue={day ?? ''}>
            <option value="">{t('Day')}</option>
            {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </div>
      </fieldset>
    </>
  );
}

/** Everyone, or a picked few. The list only shows when it's needed. */
export async function Audience({ circle, people, picked }: { circle: string; people: Person[]; picked: string[] | null }) {
  const t = await getT();
  if (!people.length) return null;
  return (
    <fieldset className="group">
      <legend>{t('Who’s invited?')}</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2.5">
        {[['all', t('All of {group}', { group: circle })], ['some', t('Pick people')]].map(([v, l]) => (
          <label key={v} className="relative flex cursor-pointer">
            <input type="radio" name="audience" value={v} defaultChecked={(v === 'some') === Boolean(picked)} className="peer sr-only" />
            <span className="btn-line w-full peer-checked:bg-blue peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">{l}</span>
          </label>
        ))}
      </div>
      <div className="mt-2 hidden group-has-[[value=some]:checked]:block">
        {people.map((p) => (
          <label key={p.id} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-rule font-normal!">
            <input type="checkbox" name="people" value={p.id} defaultChecked={picked?.includes(p.id)} className="size-6 flex-none accent-blue" />
            <Dot id={p.id} name={p.name} photo={p.photo} />
            {p.name}
          </label>
        ))}
        <p className="mt-2 text-[16px] text-soft">{t('Nobody else in {group} will see it.', { group: circle })}</p>
      </div>
    </fieldset>
  );
}

export async function ArtPicker({ legend, value }: { legend: string; value: string }) {
  const t = await getT();
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Object.entries(ART).map(([key, s]) => (
          <label key={key} className="relative block cursor-pointer text-center text-[15px]">
            <input type="radio" name="art" value={key} defaultChecked={value === key} className="peer sr-only" />
            <span className="block rounded border-4 border-transparent peer-checked:border-ink peer-focus-visible:outline-3 peer-focus-visible:outline-blue" style={{ background: s.sky }}>
              <svg viewBox="50 0 290 250" aria-hidden="true" className="block w-full" dangerouslySetInnerHTML={{ __html: s.svg }} />
            </span>
            <span className="mt-1 block font-medium">{t(s.label)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export type GatheringValues = { title: string; day: string; start: string; end: string; place: string; note: string; art: string };

export async function GatheringFields({ v, min, repeat }: { v: GatheringValues; min?: string; repeat?: boolean }) {
  const t = await getT();
  return (
    <>
      <div>
        <label htmlFor="title">{t('What is it?')}</label>
        <input id="title" name="title" defaultValue={v.title} placeholder={t('Sunday dinner')} maxLength={80} required className="mt-1.5" />
      </div>
      <div>
        <label htmlFor="day">{t('Day')}</label>
        <input id="day" name="day" type="date" defaultValue={v.day} min={min} required className="mt-1.5" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="start">{t('Starts')}</label>
          <input id="start" name="start" type="time" defaultValue={v.start} required className="mt-1.5" />
        </div>
        <div>
          <label htmlFor="end">{t('Ends')}</label>
          <input id="end" name="end" type="time" defaultValue={v.end} required className="mt-1.5" />
        </div>
      </div>
      {repeat && (
        <div>
          <label htmlFor="every">{t('Repeats')}</label>
          <select id="every" name="every" className="mt-1.5">
            <option value="">{t('Just this once')}</option>
            <option value="week">{t('Every week')}</option>
            <option value="two">{t('Every two weeks')}</option>
            <option value="month">{t('Every month, on the same date')}</option>
          </select>
        </div>
      )}
      <div>
        <label htmlFor="place">{t('Where')}</label>
        <input id="place" name="place" defaultValue={v.place} placeholder={t('Our house, or an address')} maxLength={160} className="mt-1.5" />
      </div>
      <div>
        <label htmlFor="note">{t('Note to guests (optional)')}</label>
        <textarea id="note" name="note" defaultValue={v.note} rows={3} maxLength={500} placeholder={t('Come hungry. Kids welcome.')} className="mt-1.5" />
      </div>
      <ArtPicker legend={t('Invitation picture')} value={v.art} />
    </>
  );
}
