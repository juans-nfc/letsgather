import Link from 'next/link';
import { requireMember } from '@/lib/auth';
import { cap } from '@/lib/i18n';
import { getT } from '@/lib/lang';
import { past } from '@/lib/queries';
import { monthYear, shortDate } from '@/lib/time';
import { sceneOf } from '@/components/art';
import { GroupPicture } from '@/components/group';
import { titled } from '@/components/rich';
import { Picture } from '@/components/scenes';
import { Shell } from '@/components/shell';

export const generateMetadata = titled('Memories');

export default async function Memories() {
  const { user, circles, scope, all } = await requireMember();
  const t = await getT();
  const list = await past(scope.map((c) => c.id), user.id);
  const months = Map.groupBy(list, (g) => monthYear(g.starts_at, g.timezone, t));
  return (
    <Shell title={t('Memories')} tab="/memories">
      {!list.length && (
        <div className="py-8">
          <Picture name="photos" className="mb-5 w-56 rounded-2xl bg-sun p-5" />
          <h2 className="text-[22px] font-extrabold">{t('Nothing here yet')}</h2>
          <p className="mt-1 mb-5">{t('After a gathering ends it moves here, with everyone’s photos and videos in one place.')}</p>
          <Link href="/new" className="btn w-full">{t('Plan the first one')}</Link>
        </div>
      )}
      {[...months].map(([month, items]) => (
        <section key={month} className="pt-6">
          <h2 className="mb-3 text-[22px] font-extrabold">{cap(month)}</h2>
          <ul className="flex flex-col gap-7">
            {items.map((g) => {
              const s = sceneOf(g.art);
              const group = circles.find((c) => c.id === g.circle_id)!;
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
                    <span className="mt-2 flex items-center gap-3">
                      {all && <GroupPicture art={group.art} />}
                      <span>
                        <strong className="block text-[20px] leading-tight font-extrabold">{g.title}</strong>
                        <span className="block">
                          {[all && group.name, cap(shortDate(g.starts_at, g.timezone, t)), t('{n} went', { n: g.going }), g.photos ? (g.photos === 1 ? t('1 photo') : t('{n} photos', { n: g.photos })) : t('Add photos')].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </span>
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
