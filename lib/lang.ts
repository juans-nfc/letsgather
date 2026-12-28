import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { currentUser } from './auth';
import { isLang, makeT, type Lang } from './i18n';

/** What the person picked, or what their phone is set to. */
export const getLang = cache(async (): Promise<Lang> => {
  const user = await currentUser();
  if (user?.lang) return user.lang;
  const cookie = (await cookies()).get('lg_lang')?.value;
  if (isLang(cookie)) return cookie;
  const wanted = (await headers()).get('accept-language') ?? '';
  const first = wanted.split(',').map((l) => l.trim().slice(0, 2).toLowerCase()).find(isLang);
  return first ?? 'en';
});
export const getT = async () => makeT(await getLang());
