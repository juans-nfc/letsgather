import Link from 'next/link';
import { switchCircle } from '@/app/actions';
import type { Circle } from '@/lib/auth';
import { getT } from '@/lib/lang';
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

/** Up to four group pictures in one square, for "All my groups". */
function AllPicture({ circles }: { circles: Circle[] }) {
  return (
    <span className="grid size-11 flex-none grid-cols-2 gap-0.5 overflow-hidden rounded-xl bg-white">
      {circles.slice(0, 4).map((c) => <span key={c.id} className="flex items-center overflow-hidden" style={{ background: sceneOf(c.art).sky }}><ArtSvg art={c.art} className="w-full" /></span>)}
    </span>
  );
}

/** At the top of every page: which group you're in, and the way to the others. */
export async function GroupSwitcher({ circle, circles, all }: { circle: Circle; circles: Circle[]; all: boolean }) {
  const t = await getT();
  const row = (here: boolean) => `flex w-full items-center gap-3 rounded-xl p-2 text-left ${here ? 'bg-sun' : 'hover:bg-sun/30'}`;
  const here = <span className="flex-none text-[15px] font-semibold">{t('You’re here')}</span>;
  return (
    <details key={all ? 'all' : circle.id} className="group relative w-fit max-w-full">
      <summary className="flex list-none items-center gap-2.5 rounded-2xl bg-white p-1.5 pr-3.5 text-ink [&::-webkit-details-marker]:hidden">
        {all ? <AllPicture circles={circles} /> : <GroupPicture art={circle.art} />}
        <span className="min-w-0">
          <span className="block text-[14px] leading-tight text-soft">{all ? t('You’re looking at') : t('Your group')}</span>
          <span className="block text-[19px] leading-tight font-extrabold">{all ? t('All my groups') : circle.name}</span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 size-5 flex-none group-open:rotate-180"><path d="M4 8l8 8 8-8" stroke="currentColor" strokeWidth="3.5" fill="none" /></svg>
      </summary>
      <div className="absolute left-0 z-20 mt-2 w-[min(330px,calc(100vw-40px))] rounded-2xl border-2 border-ink bg-white p-2 text-ink">
        <ul>
          {circles.length > 1 && (
            <li>
              <form action={switchCircle.bind(null, 'all', undefined)}>
                <Tap aria-current={all ? 'true' : undefined} className={row(all)}>
                  <AllPicture circles={circles} />
                  <span className="min-w-0 flex-1"><strong className="block leading-tight">{t('All my groups')}</strong><span className="block text-[15px]">{t('Everything on one calendar')}</span></span>
                  {all && here}
                </Tap>
              </form>
            </li>
          )}
          {circles.map((c) => (
            <li key={c.id}>
              <form action={switchCircle.bind(null, c.id, undefined)}>
                <Tap aria-current={!all && c.id === circle.id ? 'true' : undefined} className={row(!all && c.id === circle.id)}>
                  <GroupPicture art={c.art} />
                  <span className="min-w-0 flex-1">
                    <strong className="block leading-tight">{c.name}</strong>
                    <span className="block text-[15px]">{c.size === 1 ? t('Just you') : t('{n} people', { n: c.size })}</span>
                  </span>
                  {!all && c.id === circle.id && here}
                </Tap>
              </form>
            </li>
          ))}
        </ul>
        <div className="mt-1 border-t border-rule px-2 pt-1">
          <Link href="/groups/new" className="btn-text w-full">{t('Start another group')}</Link>
          {!all && <Link href="/people#group" className="btn-text w-full">{t('Change this group’s name or picture')}</Link>}
        </div>
      </div>
    </details>
  );
}
