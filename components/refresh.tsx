'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Brings in new answers by itself: when you come back to the page, and every 30 seconds while it's open. */
export function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const go = () => document.visibilityState === 'visible' && router.refresh();
    const timer = setInterval(go, 30_000);
    document.addEventListener('visibilitychange', go);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', go);
    };
  }, [router]);
  return null;
}
