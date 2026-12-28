import Link from 'next/link';
import { requireMember } from '@/lib/auth';
import type { Key } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { GroupSwitcher } from './group';
import { LangSwitch } from './lang-switch';
import { Street, skyOf } from './scenes';
import type { TimeOfDay } from './pictures';

const tabs = [['/', 'Week'], ['/memories', 'Memories'], ['/people', 'People']] as const satisfies [string, Key][];

/** Blue header, and the three tabs: along the bottom on a phone, in the header on a computer. */
export async function Shell({ title, over, tab, tall, wide, time = 'day', children }: {
  title: string; tall?: boolean; wide?: boolean; time?: TimeOfDay; over?: string; tab?: (typeof tabs)[number][0]; children: React.ReactNode;
}) {
  const { circle, circles, all } = await requireMember();
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(64px+env(safe-area-inset-bottom))] sm:pb-10">
      <header className="pt-[env(safe-area-inset-top)] text-white" style={{ background: skyOf(time) }}>
        <div className={`page ${wide ? 'sm:max-w-4xl' : ''} flex flex-wrap items-end justify-between gap-x-6 pt-5 pb-4`}>
          <div>
            {over ? <p className="text-[15px] font-medium">{over}</p> : <GroupSwitcher circle={circle} circles={circles} all={all} />}
            <h1 className="mt-3 text-[34px] leading-[1.05] font-extrabold">{title}</h1>
          </div>
          <nav aria-label={t('Main menu')} className="hidden gap-6 sm:flex">
            {tabs.map(([href, label]) => (
              <Link key={href} href={href} aria-current={tab === href ? 'page' : undefined}
                className="flex min-h-11 items-center font-medium underline-offset-8 hover:underline aria-[current]:font-extrabold aria-[current]:underline">{t(label)}</Link>
            ))}
          </nav>
        </div>
        <Street time={time} className={tall ? 'h-[170px] sm:h-[210px]' : 'h-[110px]'} />
      </header>
      <main className={`page flex-1 ${wide ? 'sm:max-w-4xl' : ''}`}>{children}</main>
      <nav aria-label={t('Main menu')} className="fixed inset-x-0 bottom-0 grid grid-cols-3 border-t border-rule bg-white pb-[env(safe-area-inset-bottom)] text-center text-[16px] sm:hidden">
        {tabs.map(([href, label]) => (
          <Link key={href} href={href} aria-current={tab === href ? 'page' : undefined}
            className="flex min-h-16 items-center justify-center font-medium aria-[current]:font-extrabold aria-[current]:text-blue">{t(label)}</Link>
        ))}
      </nav>
    </div>
  );
}

/** Sign-in and first-run pages: one thing to do, nothing else. */
export function Plain({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="text-white pt-[env(safe-area-inset-top)]" style={{ background: skyOf('evening') }}>
        <div className="mx-auto w-full max-w-md px-5 pt-9 pb-2">
          <p className="font-semibold">Let’s Gather</p>
          <h1 className="mt-2 text-[38px] leading-[1.02] font-extrabold">{title}</h1>
        </div>
        <Street time="evening" />
      </header>
      <main className="mx-auto w-full max-w-md px-5 py-7">
        {children}
        <div className="mt-6 border-t border-rule pt-2"><LangSwitch /></div>
      </main>
    </div>
  );
}

const colors = ['#1f3fd1', '#b3261e', '#0b6e4f', '#8a3a00', '#6b2fa0', '#0b6b80'];
/** Round for someone who's free, square for someone who can host. */
export function Dot({ id, name, photo, small, big, home }: { id: string; name: string; photo?: string | null; small?: boolean; big?: boolean; home?: boolean }) {
  const n = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return (
    <span aria-hidden="true" style={{ background: colors[n % colors.length] }} className={`grid flex-none place-items-center font-bold text-white overflow-hidden ${small ? 'size-7 text-[14px]' : big ? 'size-24 text-[40px]' : 'size-11 text-[18px]'} ${home ? (small ? 'rounded-md' : 'rounded-lg') : 'rounded-full'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo ? <img src={`/avatar/${photo}`} alt="" className="size-full object-cover" /> : [...name][0]?.toUpperCase()}
    </span>
  );
}
