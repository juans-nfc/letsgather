'use client';

import { useState } from 'react';
import { guestAnswer } from '@/app/actions';
import { Form } from './form';

type Guest = { name: string; answer: string; size: number };
const thanks: Record<string, string> = { in: 'See you there', maybe: 'Hope you can make it', no: 'Thanks for letting us know' };

export function GuestAnswer({ token, guest, going, host }: { token: string; guest: Guest | null; going: number; host: string }) {
  const [editing, setEditing] = useState(!guest);
  const [size, setSize] = useState(guest?.size ?? 1);

  if (guest && !editing) {
    return (
      <div>
        <p className="text-[26px] leading-tight font-extrabold">{thanks[guest.answer]}, {guest.name}</p>
        <p className="mt-1 text-[18px]">{guest.answer === 'in' ? `${host} has you down for ${guest.size}.` : `${host} got your answer.`}</p>
        <button type="button" onClick={() => setEditing(true)} className="min-h-11 text-[18px] font-bold underline underline-offset-4">Change my answer</button>
      </div>
    );
  }
  const step = 'grid size-12 place-items-center rounded-[10px] border-2 border-white text-[24px] font-bold disabled:opacity-40';
  const quiet = 'min-h-14 rounded-[10px] border-2 border-white text-[18px] font-bold hover:bg-white/15';
  return (
    <Form action={guestAnswer.bind(null, token)} className="flex flex-col gap-4 text-[18px] [&_.text-red]:text-white [&_.text-red]:underline">
      <p className="text-[22px] font-bold">{going > 1 ? `${going} are going. Are you?` : 'Are you going?'}</p>
      <div>
        <label htmlFor="guest-name">Your name</label>
        <input id="guest-name" name="name" defaultValue={guest?.name} autoComplete="name" maxLength={40} required className="mt-1.5 rounded-[10px]! border-white!" />
      </div>
      <div className="flex items-center justify-between">
        <span className="font-semibold">How many of you?</span>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label="One fewer" disabled={size <= 1} onClick={() => setSize(size - 1)} className={step}>−</button>
          <output className="w-10 text-center text-[24px] font-extrabold">{size}</output>
          <button type="button" aria-label="One more" disabled={size >= 20} onClick={() => setSize(size + 1)} className={step}>+</button>
        </div>
        <input type="hidden" name="size" value={size} />
      </div>
      <div className="grid grid-cols-[2fr_1fr_1fr] gap-2">
        <button name="answer" value="in" className="min-h-14 rounded-[10px] bg-[#ffc93c] text-[19px] font-extrabold text-(--deep) hover:bg-[#ffd76b]">I’m in</button>
        <button name="answer" value="maybe" className={quiet}>Maybe</button>
        <button name="answer" value="no" className={quiet}>Can’t</button>
      </div>
      <p className="text-[16px]">No account or download needed.</p>
    </Form>
  );
}
