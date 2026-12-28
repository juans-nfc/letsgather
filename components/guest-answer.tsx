'use client';

import { useState } from 'react';
import { guestAnswer } from '@/app/actions';
import type { Key } from '@/lib/i18n';
import { Form } from './form';
import { useT } from './lang';

type Guest = { name: string; answer: string; size: number };
const thanks: Record<string, Key> = { in: 'See you there, {name}', maybe: 'Hope you can make it, {name}', no: 'Thanks for letting us know, {name}' };

export function GuestAnswer({ token, guest, going, host }: { token: string; guest: Guest | null; going: number; host: string }) {
  const t = useT();
  const [editing, setEditing] = useState(!guest);
  const [size, setSize] = useState(guest?.size ?? 1);

  if (guest && !editing) {
    return (
      <div>
        <p className="text-[26px] leading-tight font-extrabold">{t(thanks[guest.answer], { name: guest.name })}</p>
        <p className="mt-1 text-[18px]">{guest.answer === 'in' ? t('{host} has you down for {n}.', { host, n: guest.size }) : t('{host} got your answer.', { host })}</p>
        <button type="button" onClick={() => setEditing(true)} className="min-h-11 text-[18px] font-bold underline underline-offset-4">{t('Change my answer')}</button>
      </div>
    );
  }
  const step = 'grid size-12 place-items-center rounded-[10px] border-2 border-white text-[24px] font-bold disabled:opacity-40';
  const quiet = 'min-h-14 rounded-[10px] border-2 border-white px-1 text-[17px] font-bold hover:bg-white/15';
  return (
    <Form action={guestAnswer.bind(null, token)} className="flex flex-col gap-4 text-[18px] [&_.text-red]:text-white [&_.text-red]:underline">
      <p className="text-[22px] font-bold">{going > 1 ? t('{n} are going. Are you?', { n: going }) : t('Are you going?')}</p>
      <div>
        <label htmlFor="guest-name">{t('Your name')}</label>
        <input id="guest-name" name="name" defaultValue={guest?.name} autoComplete="name" maxLength={40} required className="mt-1.5 rounded-[10px]! border-white!" />
      </div>
      <div className="flex items-center justify-between">
        <span className="font-semibold">{t('How many of you?')}</span>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label={t('One fewer')} disabled={size <= 1} onClick={() => setSize(size - 1)} className={step}>−</button>
          <output className="w-10 text-center text-[24px] font-extrabold">{size}</output>
          <button type="button" aria-label={t('One more')} disabled={size >= 20} onClick={() => setSize(size + 1)} className={step}>+</button>
        </div>
        <input type="hidden" name="size" value={size} />
      </div>
      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-2">
        <button name="answer" value="in" className="min-h-14 rounded-[10px] bg-[#ffc93c] text-[19px] font-extrabold text-(--deep) hover:bg-[#ffd76b]">{t('I’m in')}</button>
        <button name="answer" value="maybe" className={quiet}>{t('Maybe')}</button>
        <button name="answer" value="no" className={quiet}>{t('Can’t')}</button>
      </div>
      <p className="text-[16px]">{t('No account or download needed.')}</p>
    </Form>
  );
}
