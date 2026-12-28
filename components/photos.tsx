'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export type Photo = { id: string; width: number; height: number; by: string; mine: boolean };

export function Photos({ gatheringId, photos, title }: { gatheringId: string; photos: Photo[]; title: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState('');
  const shown = open === null ? null : photos[open];
  const move = (n: number) => setOpen((i) => (i === null ? i : (i + n + photos.length) % photos.length));

  useEffect(() => {
    if (shown) {
      if (!dialog.current?.open) dialog.current?.showModal();
    } else dialog.current?.close();
  }, [shown]);

  async function upload(files: File[]) {
    setError('');
    const problems: string[] = [];
    for (const [i, file] of files.entries()) {
      setProgress({ done: i, total: files.length });
      try {
        const res = await fetch(`/api/upload?g=${gatheringId}`, { method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream' } });
        if (!res.ok) problems.push((await res.json().catch(() => null))?.error ?? 'A photo was too big to send.');
      } catch {
        problems.push('The connection dropped.');
      }
    }
    setProgress(null);
    if (problems.length) setError(`${problems.length} of ${files.length} didn’t go through. ${problems[0]}`);
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm('Remove this photo for everyone?')) return;
    const res = await fetch(`/api/upload?id=${id}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) return setError('The photo could not be removed. Try again.');
    setOpen(null);
    router.refresh();
  }

  return (
    <div>
      {photos.length > 0 && (
        <ul className="mb-4 grid grid-cols-3 gap-1 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(i)} className="block w-full" aria-label={`Open photo ${i + 1}, from ${p.by}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/photo/${p.id}?thumb`} alt="" loading="lazy" className="aspect-square w-full bg-rule object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className={`btn-line relative w-full focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink ${progress ? 'opacity-60' : 'cursor-pointer'}`}>
        <span aria-live="polite">{progress ? `Adding ${progress.done + 1} of ${progress.total}` : 'Add photos'}</span>
        {/* Asking for these types makes iPhones convert HEIC to JPEG by themselves. */}
        <input
          type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={!!progress} className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length) void upload(files);
          }}
        />
      </label>
      {error && <p role="alert" className="mt-2 font-semibold text-red">{error}</p>}

      <dialog
        ref={dialog} aria-label="Photo" onClose={() => setOpen(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') move(1);
          if (e.key === 'ArrowLeft') move(-1);
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink text-white"
      >
        {shown && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between px-5 py-2">
              <p>From {shown.by}</p>
              <button type="button" onClick={() => setOpen(null)} className="min-h-11 font-bold underline underline-offset-4">Close</button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/photo/${shown.id}`} alt={`${title}, photo ${open! + 1} of ${photos.length}`} className="min-h-0 flex-1 object-contain" />
            <div className="flex items-center justify-between px-5 pt-2 pb-6">
              <button type="button" onClick={() => move(-1)} className="min-h-11 pr-4 font-bold">Previous</button>
              {shown.mine
                ? <button type="button" onClick={() => remove(shown.id)} className="min-h-11 px-3 underline underline-offset-4">Remove</button>
                : <span>{open! + 1} of {photos.length}</span>}
              <button type="button" onClick={() => move(1)} className="min-h-11 pl-4 font-bold">Next</button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
