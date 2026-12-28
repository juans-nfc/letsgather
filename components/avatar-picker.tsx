'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useT } from './lang';

export function AvatarPicker({ has, children }: { has: boolean; children: React.ReactNode }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(file: File | null) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/avatar', file ? { method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream' } } : { method: 'DELETE' });
      if (!res.ok) setError((await res.json().catch(() => null))?.error ?? t('That didn’t work. Try again.'));
    } catch {
      setError(t('The connection dropped.'));
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="mb-5">
      <div className="flex items-center gap-4">
        {children}
        <div>
          <label className={`btn-line relative focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink ${busy ? 'opacity-60' : 'cursor-pointer'}`}>
            {busy ? t('Saving') : has ? t('Change photo') : t('Add your photo')}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void send(file);
              }} />
          </label>
          {has && <button type="button" disabled={busy} onClick={() => send(null)} className="btn-text ml-4">{t('Remove')}</button>}
        </div>
      </div>
      {error && <p role="alert" className="mt-2 font-semibold text-red">{error}</p>}
    </div>
  );
}
