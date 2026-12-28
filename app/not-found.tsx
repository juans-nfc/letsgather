import Link from 'next/link';
import { getT } from '@/lib/lang';
import { Plain } from '@/components/shell';

export default async function NotFound() {
  const t = await getT();
  return <Plain title={t('We can’t find that')}><p className="mb-5">{t('It may have been removed, or it belongs to a group you’re not in.')}</p><Link href="/" className="btn w-full">{t('Go to this week')}</Link></Plain>;
}
