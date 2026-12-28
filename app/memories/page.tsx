import Link from 'next/link';
import { requireMember } from '@/lib/auth';
import { past } from '@/lib/queries';
import { monthYear, shortDate } from '@/lib/time';
import { sceneOf } from '@/components/art';
import { Picture } from '@/components/scenes';
import { Shell } from '@/components/shell';

export const metadata = { title: 'Memories' };

export default async function Memories() {
  const { user, circle } = await requireMember();
  const list = await past(circle.id, user.id);
  const months = Map.groupBy(list, (g) => monthYear(g.starts_at, circle.timezone));
  return (
    <Shell title="Memories" over={circle.name} tab="/memories">
      {!list.length && (
        <div className="py-8">
          <Picture name="photos" className="mb-5 w-56 rounded-2xl bg-sun p-5" />
          <h2 className="text-[22px] font-extrabold">Nothing here yet</h2>
          <p className="mt-1 mb-5">After a gathering ends it moves here, with everyone’s photos in one place.</p>
          <Link href="/new" className="btn w-full">Plan the first one</Link>
        </div>
      )}
      {[...months].map(([month, items]) => (
        <section key={month} className="pt-6">
          <h2 className="mb-3 text-[22px] font-extrabold">{month}</h2>
          <ul className="flex flex-col gap-7">
            {items.map((g) => {
              const s = sceneOf(g.art);
              return (
                <li key={g.id}>
                  <Link href={`/g/${g.id}`} className="block hover:text-blue">
                    {g.cover.length ? (
                      <span className={`grid gap-1 ${['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3'][g.cover.length]}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {g.cover.map((id) => <img key={id} src={`/photo/${id}?thumb`} alt="" loading="lazy" className="h-44 w-full bg-rule object-cover" />)}
                      </span>
                    ) : (
                      <span className="block h-44" style={{ background: s.sky }}>
                        <svg viewBox="0 0 390 250" aria-hidden="true" className="mx-auto h-full" dangerouslySetInnerHTML={{ __html: s.svg }} />
                      </span>
                    )}
                    <strong className="mt-2 block text-[20px] leading-tight font-extrabold">{g.title}</strong>
                    <span>{shortDate(g.starts_at, circle.timezone)}, {g.going} went. {g.photos ? `${g.photos} photo${g.photos === 1 ? '' : 's'}` : 'Add photos'}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Shell>
  );
}
