'use client';

import { useEffect, useState } from 'react';

type Status = 'checking' | 'off' | 'on' | 'blocked' | 'install' | 'unsupported';

/** Turns push alerts on for this phone or computer. */
export function Alerts() {
  const [status, setStatus] = useState<Status>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const iPhone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const installed = window.matchMedia('(display-mode: standalone)').matches;
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return setStatus(iPhone && !installed ? 'install' : 'unsupported');
      const reg = await navigator.serviceWorker.register('/sw.js');
      if (Notification.permission === 'denied') return setStatus('blocked');
      setStatus((await reg.pushManager.getSubscription()) ? 'on' : 'off');
    })().catch(() => setStatus('unsupported'));
  }, []);

  async function turnOn() {
    setBusy(true);
    setError('');
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setStatus(Notification.permission === 'denied' ? 'blocked' : 'off');
      const { key } = await (await fetch('/api/push')).json();
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const res = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) });
      if (!res.ok) {
        await sub.unsubscribe();
        throw new Error();
      }
      setStatus('on');
    } catch {
      setError('Alerts could not be turned on. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setStatus('off');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {status === 'off' && <button type="button" disabled={busy} onClick={turnOn} className="btn w-full">Turn on alerts</button>}
      {status === 'on' && <p>Alerts are on for this device. <button type="button" disabled={busy} onClick={turnOff} className="btn-text">Turn off</button></p>}
      {status === 'blocked' && <p>Alerts are blocked. Allow notifications for this site in your phone’s settings, then come back.</p>}
      {status === 'install' && (
        <div>
          <p>iPhones only allow alerts from apps on the Home Screen:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-6"><li>Open this page in Safari</li><li>Tap Share, then Add to Home Screen</li><li>Open Let’s Gather from there and come back here</li></ol>
        </div>
      )}
      {status === 'unsupported' && <p>This browser can’t show alerts.</p>}
      {error && <p role="alert" className="mt-2 font-semibold text-red">{error}</p>}
    </div>
  );
}
