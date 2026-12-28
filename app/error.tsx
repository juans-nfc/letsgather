'use client';

import { useT } from '@/components/lang';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useT();
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-[34px] leading-tight font-extrabold">{t('Something broke on our side')}</h1>
      <p className="mt-2 mb-5">{t('Your answers and photos are safe. Try again in a moment.')}</p>
      <button type="button" onClick={reset} className="btn w-full">{t('Try again')}</button>
    </main>
  );
}
