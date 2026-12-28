import type { NextRequest } from 'next/server';
import { APP_URL } from './env';

/** Uploads must come from our own pages. */
export function fromUs(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin || origin === new URL(APP_URL).origin) return true;
  try {
    return new URL(origin).host === req.headers.get('host');
  } catch {
    return false;
  }
}

/** The raw body, or null once it goes over the limit. */
export async function readBody(req: NextRequest, max: number): Promise<Buffer | null> {
  if (Number(req.headers.get('content-length')) > max) return null;
  if (!req.body) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
