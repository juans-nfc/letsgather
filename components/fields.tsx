import { ART } from './art';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function ProfileFields({ name, month, day }: { name?: string | null; month?: number | null; day?: number | null }) {
  return (
    <>
      <div>
        <label htmlFor="name">Your name</label>
        <input id="name" name="name" defaultValue={name ?? ''} autoComplete="given-name" maxLength={40} required className="mt-1.5" />
      </div>
      <fieldset>
        <legend>Birthday (optional)</legend>
        <div className="mt-1.5 grid grid-cols-[2fr_1fr] gap-2">
          <select name="month" aria-label="Month" defaultValue={month ?? ''}>
            <option value="">Month</option>
            {months.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select name="day" aria-label="Day" defaultValue={day ?? ''}>
            <option value="">Day</option>
            {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </div>
      </fieldset>
    </>
  );
}

type Person = { id: string; name: string };

/** Everyone, or a picked few. The list only shows when it's needed. */
export function Audience({ circle, people, picked }: { circle: string; people: Person[]; picked: string[] | null }) {
  if (!people.length) return null;
  return (
    <fieldset className="group">
      <legend>Who’s invited?</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2.5">
        {[['all', `All of ${circle}`], ['some', 'Pick people']].map(([v, l]) => (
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
            {p.name}
          </label>
        ))}
        <p className="mt-2 text-[16px] text-soft">Nobody else in {circle} will see it.</p>
      </div>
    </fieldset>
  );
}

export function ArtPicker({ legend, value }: { legend: string; value: string }) {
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
            <span className="mt-1 block font-medium">{s.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export type GatheringValues = { title: string; day: string; start: string; end: string; place: string; note: string; art: string };

export function GatheringFields({ v, min }: { v: GatheringValues; min?: string }) {
  return (
    <>
      <div>
        <label htmlFor="title">What is it?</label>
        <input id="title" name="title" defaultValue={v.title} placeholder="Sunday dinner" maxLength={80} required className="mt-1.5" />
      </div>
      <div>
        <label htmlFor="day">Day</label>
        <input id="day" name="day" type="date" defaultValue={v.day} min={min} required className="mt-1.5" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="start">Starts</label>
          <input id="start" name="start" type="time" defaultValue={v.start} required className="mt-1.5" />
        </div>
        <div>
          <label htmlFor="end">Ends</label>
          <input id="end" name="end" type="time" defaultValue={v.end} required className="mt-1.5" />
        </div>
      </div>
      <div>
        <label htmlFor="place">Where</label>
        <input id="place" name="place" defaultValue={v.place} placeholder="Our house, or an address" maxLength={160} className="mt-1.5" />
      </div>
      <div>
        <label htmlFor="note">Note to guests (optional)</label>
        <textarea id="note" name="note" defaultValue={v.note} rows={3} maxLength={500} placeholder="Come hungry. Kids welcome." className="mt-1.5" />
      </div>
      <ArtPicker legend="Invitation picture" value={v.art} />
    </>
  );
}
