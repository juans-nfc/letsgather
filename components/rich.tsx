import { Fragment } from 'react';
import type { Metadata } from 'next';
import type { Key } from '@/lib/i18n';
import { getT } from '@/lib/lang';

/** Puts bold names, links and so on into a phrase: the word order changes between languages. */
export function Rich({ text, parts }: { text: string; parts: Record<string, React.ReactNode> }) {
  return text.split(/(\{\w+\})/).map((bit, i) => {
    const name = /^\{(\w+)\}$/.exec(bit)?.[1];
    return <Fragment key={i}>{name && name in parts ? parts[name] : bit}</Fragment>;
  });
}

/** The browser tab's title, in the reader's language. */
export const titled = (key: Key) => async (): Promise<Metadata> => ({ title: (await getT())(key) });
