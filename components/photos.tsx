'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useT } from './lang';

export type Photo = { id: string; kind: 'photo' | 'video'; status: 'ready' | 'processing' | 'failed'; by: string | null; mine: boolean };

const PIECE = 8 * 1024 * 1024;

export function Photos({ gatheringId, photos, title }: { gatheringId: string; photos: Photo[]; title: string }) {
  const t = useT();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ n: number; total: number; percent: number | null } | null>(null);
  const [error, setError] = useState('');
  const ready = photos.filter((p) => p.status === 'ready');
  const at = ready.findIndex((p) => p.id === open);
  const shown = at < 0 ? null : ready[at];
  const move = (n: number) => shown && setOpen(ready[(at + n + ready.length) % ready.length].id);
  const converting = photos.some((p) => p.status === 'processing');

  useEffect(() => {
    if (shown) {
      if (!dialog.current?.open) dialog.current?.showModal();
    } else dialog.current?.close();
  }, [shown]);

  useEffect(() => {
    if (!converting) return;
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [converting, router]);

  /** Returns what went wrong, or null. */
  async function sendPhoto(file: File) {
    const res = await fetch(`/api/upload?g=${gatheringId}`, { method: 'POST', body: file, headers: { 'Content-Type': 'application/octet-stream' } });
    return res.ok ? null : ((await res.json().catch(() => null))?.error ?? t('A photo was too big to send.'));
  }

  /** In pieces, picking up where it stopped if the signal drops for a moment. */
  async function sendVideo(file: File, onPercent: (n: number) => void) {
    const begin = await fetch(`/api/upload/video?g=${gatheringId}&size=${file.size}`, { method: 'POST' });
    const begun = await begin.json().catch(() => null);
    if (!begin.ok) return begun?.error ?? t('That didn’t work. Try again.');
    let sent = 0;
    let misses = 0;
    while (sent < file.size) {
      try {
        const res = await fetch(`/api/upload/video?id=${begun.id}&at=${sent}`, {
          method: 'PUT', body: file.slice(sent, sent + PIECE), headers: { 'Content-Type': 'application/octet-stream' },
        });
        const data = await res.json().catch(() => null);
        if (res.status >= 400 && res.status < 500) return data?.error ?? t('That didn’t work. Try again.');
        if (!res.ok || typeof data?.received !== 'number') throw new Error();
        sent = data.received;
        misses = 0;
        onPercent(Math.round((sent / file.size) * 100));
      } catch {
        if (++misses > 6) return t('The connection dropped.');
        await new Promise((r) => setTimeout(r, misses * 1500));
      }
    }
    return null;
  }

  async function upload(files: File[]) {
    setError('');
    const problems: string[] = [];
    for (const [i, file] of files.entries()) {
      const video = file.type.startsWith('video/');
      setProgress({ n: i + 1, total: files.length, percent: video ? 0 : null });
      try {
        const problem = video ? await sendVideo(file, (percent) => setProgress({ n: i + 1, total: files.length, percent })) : await sendPhoto(file);
        if (problem) problems.push(problem);
      } catch {
        problems.push(t('The connection dropped.'));
      }
    }
    setProgress(null);
    if (problems.length) setError(`${t('{n} of {total} didn’t go through.', { n: problems.length, total: files.length })} ${problems[0]}`);
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm(t('Remove this for everyone?'))) return;
    const res = await fetch(`/api/upload?id=${id}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) return setError(t('That didn’t work. Try again.'));
    setOpen(null);
    router.refresh();
  }

  const from = (p: Photo) => t('From {name}', { name: p.by ?? t('someone') });
  return (
    <div>
      {photos.length > 0 && (
        <ul className="mb-4 grid grid-cols-3 gap-1 sm:grid-cols-4">
          {photos.map((p) => (
            <li key={p.id}>
              {p.status === 'ready' ? (
                <button type="button" onClick={() => setOpen(p.id)} className="relative block w-full" aria-label={`${p.kind === 'video' ? t('Play video') : t('Open photo')}. ${from(p)}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/photo/${p.id}?thumb`} alt="" loading="lazy" className="aspect-square w-full bg-rule object-cover" />
                  {p.kind === 'video' && (
                    <span className="absolute inset-0 grid place-items-center"><span className="grid size-12 place-items-center rounded-full bg-ink/80"><svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1 size-6"><path d="M5 3l15 9-15 9z" fill="#fff" /></svg></span></span>
                  )}
                </button>
              ) : (
                <div className="grid aspect-square w-full place-items-center bg-[#ececf2] p-1.5 text-center text-[14px] leading-tight">
                  {p.status === 'processing' ? <span>{t('Getting the video ready')}</span> : (
                    <span>{t('This video couldn’t be opened')}{p.mine && <button type="button" onClick={() => remove(p.id)} className="min-h-11 font-bold underline underline-offset-4">{t('Remove')}</button>}</span>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <label className={`btn-line relative w-full focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink ${progress ? 'opacity-70' : 'cursor-pointer'}`}>
        <span role="status">{progress ? `${t('Adding {n} of {total}', { n: progress.n, total: progress.total })}${progress.percent === null ? '' : `, ${progress.percent}%`}` : t('Add photos or videos')}</span>
        {/* Asking for these photo types makes iPhones convert HEIC to JPEG by themselves. */}
        <input
          type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" disabled={!!progress} className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length) void upload(files);
          }}
        />
      </label>
      {progress && progress.percent !== null && <p className="mt-2 text-[16px]">{t('Keep this page open until it’s done.')}</p>}
      {error && <p role="alert" className="mt-2 font-semibold text-red">{error}</p>}

      <dialog
        ref={dialog} aria-label={title} onClose={() => setOpen(null)}
        onKeyDown={(e) => {
          if ((e.target as HTMLElement).tagName === 'VIDEO') return;
          if (e.key === 'ArrowRight') move(1);
          if (e.key === 'ArrowLeft') move(-1);
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink text-white"
      >
        {shown && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between px-5 py-2">
              <p>{from(shown)}</p>
              <button type="button" onClick={() => setOpen(null)} className="min-h-11 font-bold underline underline-offset-4">{t('Close')}</button>
            </div>
            {shown.kind === 'video' ? (
              <video key={shown.id} src={`/video/${shown.id}`} poster={`/photo/${shown.id}`} controls playsInline autoPlay className="min-h-0 w-full flex-1 object-contain" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={shown.id} src={`/photo/${shown.id}`} alt={`${title}, ${at + 1}/${ready.length}`} className="min-h-0 flex-1 object-contain" />
            )}
            <div className="flex items-center justify-between px-5 pt-2 pb-6">
              <button type="button" onClick={() => move(-1)} className="min-h-11 pr-4 font-bold">{t('Previous')}</button>
              {shown.mine
                ? <button type="button" onClick={() => remove(shown.id)} className="min-h-11 px-3 underline underline-offset-4">{t('Remove')}</button>
                : <span>{at + 1}/{ready.length}</span>}
              <button type="button" onClick={() => move(1)} className="min-h-11 pl-4 font-bold">{t('Next')}</button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
