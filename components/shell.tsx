import Link from 'next/link';

const tabs = [['/', 'Week'], ['/memories', 'Memories'], ['/people', 'People']] as const;

/** Blue header, and the three tabs: along the bottom on a phone, in the header on a computer. */
export function Shell({ title, over, tab, action, children }: {
  title: string; over?: string; tab?: (typeof tabs)[number][0]; action?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(64px+env(safe-area-inset-bottom))] sm:pb-10">
      <header className="bg-blue pt-[env(safe-area-inset-top)] text-white">
        <div className="page flex flex-wrap items-end justify-between gap-x-6 pt-5 pb-4">
          <div>
            {over && <p className="text-[15px] font-medium">{over}</p>}
            <h1 className="text-[34px] leading-[1.05] font-extrabold">{title}</h1>
          </div>
          {action}
          <nav aria-label="Main" className="hidden gap-6 sm:flex">
            {tabs.map(([href, label]) => (
              <Link key={href} href={href} aria-current={tab === href ? 'page' : undefined}
                className="flex min-h-11 items-center font-medium underline-offset-8 hover:underline aria-[current]:font-extrabold aria-[current]:underline">{label}</Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="page flex-1">{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 grid grid-cols-3 border-t border-rule bg-white pb-[env(safe-area-inset-bottom)] text-center text-[16px] sm:hidden">
        {tabs.map(([href, label]) => (
          <Link key={href} href={href} aria-current={tab === href ? 'page' : undefined}
            className="flex min-h-16 items-center justify-center font-medium aria-[current]:font-extrabold aria-[current]:text-blue">{label}</Link>
        ))}
      </nav>
    </div>
  );
}

/** Sign-in and first-run pages: one thing to do, nothing else. */
export function Plain({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="bg-blue pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto w-full max-w-md px-5 pt-10 pb-7">
          <p className="font-semibold">Let’s Gather</p>
          <h1 className="mt-2 text-[38px] leading-[1.02] font-extrabold">{title}</h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-md px-5 py-7">{children}</main>
    </div>
  );
}

const colors = ['#1f3fd1', '#b3261e', '#0b6e4f', '#8a3a00', '#6b2fa0', '#0b6b80'];
export function Dot({ id, name }: { id: string; name: string }) {
  const n = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return (
    <span aria-hidden="true" style={{ background: colors[n % colors.length] }} className="grid size-9 flex-none place-items-center rounded-full text-[15px] font-bold text-white">
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
