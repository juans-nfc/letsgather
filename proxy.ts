import { NextResponse, type NextRequest } from 'next/server';
import { APP_URL } from '@/lib/env';

/** www.your-domain goes to your-domain, so nobody ends up signed in on one and not the other. */
export function proxy(req: NextRequest) {
  const home = new URL(APP_URL);
  if (req.headers.get('host') !== `www.${home.host}`) return NextResponse.next();
  return NextResponse.redirect(new URL(req.nextUrl.pathname + req.nextUrl.search, home), 308);
}
