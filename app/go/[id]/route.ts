import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { circlesOf, currentUser } from '@/lib/auth';
import { cookieOptions } from '@/lib/env';

/** Alerts and links come through here, so the app opens on the group they are about. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const to = req.nextUrl.searchParams.get('to') ?? '/';
  const user = await currentUser();
  const jar = await cookies();
  // On "All my groups", the calendar already shows this group, so stay there.
  const stay = jar.get('lg_circle')?.value === 'all' && /^\/(\?|$)/.test(to);
  if (user && !stay && (await circlesOf(user.id)).some((c) => c.id === id)) {
    jar.set('lg_circle', id, { ...cookieOptions, maxAge: 400 * 86_400 });
  }
  // Only ever to a page of ours.
  const safe = /^\/(?![/\\])[\x21-\x7e]*$/.test(to) ? to : '/';
  return new Response(null, { status: 307, headers: { Location: safe, 'Cache-Control': 'no-store' } });
}
