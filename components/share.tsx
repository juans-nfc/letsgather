'use client';

import { useState } from 'react';
import { useT } from './lang';

/** Opens the phone's share sheet, so the invite goes out as a text from you, not from a strange number. */
export function Share({ url, text, children, className = 'btn w-full' }: { url: string; text: string; children: React.ReactNode; className?: string }) {
  const t = useT();
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  return (
    <div>
      <button
        type="button"
        className={className}
        onClick={async () => {
          if (navigator.share) {
            try {
              await navigator.share({ text, url });
              return;
            } catch (error) {
              if ((error as Error).name === 'AbortError') return;
            }
          }
          try {
            await navigator.clipboard.writeText(`${text} ${url}`);
            setCopied('yes');
          } catch {
            setCopied('no');
          }
        }}
      >
        {children}
      </button>
      <div role="status" className="empty:hidden">
        {copied === 'yes' && <p className="mt-2 font-semibold">{t('Copied. Paste it into a text.')}</p>}
        {copied === 'no' && <p className="mt-2">{t('Copy this link:')} <span className="select-all font-semibold">{url}</span></p>}
      </div>
    </div>
  );
}
