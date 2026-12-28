import { es } from './es';

export type Lang = 'en' | 'es';
/** Every English phrase in the app. A phrase with no Spanish is a type error, so none can be forgotten. */
export type Key = keyof typeof es;
export type T = { (key: Key, vars?: Record<string, string | number>): string; lang: Lang };

export function makeT(lang: Lang): T {
  const t = (key: Key, vars?: Record<string, string | number>) => {
    const phrase: string = lang === 'es' ? es[key] : key;
    return vars ? phrase.replace(/\{(\w+)\}/g, (all, name) => (name in vars ? String(vars[name]) : all)) : phrase;
  };
  return Object.assign(t, { lang });
}

export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'es';
export const locale = (lang: Lang) => (lang === 'es' ? 'es-US' : 'en-US');
/** Spanish writes days and months in lower case, which looks wrong at the start of a heading. */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
