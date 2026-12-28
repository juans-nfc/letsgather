'use client';

import { createContext, useContext, useMemo } from 'react';
import { makeT, type Lang } from '@/lib/i18n';

const Current = createContext<Lang>('en');
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Current value={lang}>{children}</Current>;
}
export function useT() {
  const lang = useContext(Current);
  return useMemo(() => makeT(lang), [lang]);
}
