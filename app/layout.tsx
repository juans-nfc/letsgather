import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/archivo';
import '@fontsource-variable/outfit';
import './globals.css';
import { APP_URL } from '@/lib/env';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: { default: "Let's Gather", template: "%s | Let's Gather" },
  description: 'See who’s around, and get together.',
  applicationName: "Let's Gather",
  appleWebApp: { capable: true, title: "Let's Gather", statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: '#1f3fd1', width: 'device-width', initialScale: 1 };
// Every page depends on who is asking, so nothing is built ahead of time.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
