import Link from 'next/link';
import { switchCircle } from '@/app/actions';
import type { Circle } from '@/lib/auth';
import { sceneOf } from './art';
import { Tap } from './form';
import { ArtSvg } from './scenes';

export function GroupPicture({ art, className = 'size-11' }: { art: string; className?: string }) {
  return (
    <span className={`flex flex-none items-center overflow-hidden rounded-xl ${className}`} style={{ background: sceneOf(art).sky }}>
      <ArtSvg art={art} className="w-full" />
    </span>
  );
}

const people = (n: number) => (n === 1 ? 'Just you' : `${n} people`);

/** At the top of every page: which group you're in, and the way to the others. */
export function GroupSwitcher({ circle, circles }: { circle: Circle; circles: Circle[] }) {
  return (
    <details key={circle.id} className="group relative w-fit max-w-full">
      <summary className="flex list-none items-center gap-2.5 rounded-2xl bg-white p-1.5 pr-3.5 text-ink [&::-webkit-details-marker]:hidden">
        <GroupPicture art={circle.art} />
        <span className="min-w-0">
          <span className="block text-[14px] leading-tight text-soft">Your group</span>
          <span className="block text-[19px] leading-tight font-extrabold">{circle.name}</span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 size-5 flex-none group-open:rotate-180"><path d="M4 8l8 8 8-8" stroke="currentColor" strokeWidth="3.5" fill="none" /></svg>
      </summary>
      <div className="absolute left-0 z-20 mt-2 w-[min(330px,calc(100vw-40px))] rounded-2xl border-2 border-ink bg-white p-2 text-ink">
        <ul>
          {circles.map((c) => (
            <li key={c.id}>
              <form action={switchCircle.bind(null, c.id)}>
                <Tap aria-current={c.id === circle.id ? 'true' : undefined} className={`flex w-full items-center gap-3 rounded-xl p-2 text-left ${c.id === circle.id ? 'bg-sun' : 'hover:bg-sun/30'}`}>
                  <GroupPicture art={c.art} />
                  <span className="min-w-0 flex-1">
                    <strong className="block leading-tight">{c.name}</strong>
                    <span className="block text-[15px]">{people(c.size)}</span>
                  </span>
                  {c.id === circle.id && <span className="flex-none text-[15px] font-semibold">You’re here</span>}
                </Tap>
              </form>
            </li>
          ))}
        </ul>
        <div className="mt-1 border-t border-rule px-2 pt-1">
          <Link href="/groups/new" className="btn-text w-full">Start another group</Link>
          <Link href="/people#group" className="btn-text w-full">Change this group’s name or picture</Link>
        </div>
      </div>
    </details>
  );
}
